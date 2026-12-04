import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PagsmileNotificationDto } from './dto/pagsmile-notification.dto';
import { Payment, PaymentStatus } from './entities/payment.entity';
import { HistoryService } from '../history/history.service';
import { PAYMENT_GATEWAY } from './gateways/payment-gateway.interface';
import type {
  GatewayPaymentResult,
  PaymentGateway,
} from './gateways/payment-gateway.interface';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(Payment) private readonly payments: Repository<Payment>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
    private readonly history: HistoryService,
  ) {}

  async create(userId: string, input: CreatePaymentDto) {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('Usuário não encontrado');

    const payment = this.payments.create({
      user,
      merchantOrderId: `FD${randomUUID().replaceAll('-', '').toUpperCase()}`,
      amount: input.amount,
      currency: input.currency,
      subject: input.subject,
      status: PaymentStatus.CREATING,
    });
    await this.payments.save(payment);

    let gatewayResult: GatewayPaymentResult;
    try {
      gatewayResult = await this.gateway.createPayment({
        orderId: payment.merchantOrderId,
        userId: user.id,
        amount: payment.amount,
        currency: payment.currency,
        subject: payment.subject,
        content: input.content,
        method: input.method,
        returnUrl: input.returnUrl,
      });
    } catch (error) {
      // On timeouts the provider may have created the order and still send a webhook.
      if (!(error instanceof ServiceUnavailableException)) {
        await this.payments.manager.transaction(async (manager) => {
          const current = await manager.getRepository(Payment).findOne({
            where: { id: payment.id },
            lock: { mode: 'pessimistic_write' },
          });
          if (current?.status === PaymentStatus.CREATING) {
            current.status = PaymentStatus.FAILED;
            await manager.getRepository(Payment).save(current);
          }
        });
      }
      throw error;
    }

    const updated = await this.payments.manager.transaction(async (manager) => {
      const current = await manager.getRepository(Payment).findOne({
        where: { id: payment.id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!current) throw new NotFoundException('Pagamento não encontrado');

      if (gatewayResult.transactionId) {
        current.providerTransactionId = gatewayResult.transactionId;
      }
      current.checkoutUrl = gatewayResult.checkoutUrl;
      current.providerResponse = gatewayResult.response;
      if (current.status === PaymentStatus.CREATING) {
        current.status = PaymentStatus.PENDING;
      }
      return manager.getRepository(Payment).save(current);
    });

    return this.toResponse(updated);
  }

  async findAllForUser(userId: string) {
    const payments = await this.payments.find({
      where: { user: { id: userId } },
      order: { createdAt: 'DESC' },
    });
    return payments.map((payment) => this.toResponse(payment));
  }

  async findOneForUser(id: string, userId: string) {
    const payment = await this.payments.findOne({
      where: { id, user: { id: userId } },
    });
    if (!payment) throw new NotFoundException('Pagamento não encontrado');
    return this.toResponse(payment);
  }

  async processWebhook(
    notification: PagsmileNotificationDto,
    rawBody: Buffer | undefined,
    headers: Record<string, string | string[] | undefined>,
  ): Promise<{ result: string }> {
    if (!rawBody || !this.gateway.verifyWebhookSignature(rawBody, headers, notification?.app_id)) {
      throw new UnauthorizedException('Assinatura do webhook Pagsmile inválida');
    }
    if (!notification?.out_trade_no || !notification?.trade_status) {
      throw new BadRequestException('Notificação Pagsmile sem número ou status do pedido');
    }

    const targetStatus = this.mapProviderStatus(notification.trade_status);
    if (!targetStatus) return { result: 'success' };

    await this.payments.manager.transaction(async (manager) => {
      const payment = await manager.getRepository(Payment).findOne({
        where: { merchantOrderId: notification.out_trade_no },
        relations: { user: true },
        lock: { mode: 'pessimistic_write' },
      });
      if (!payment) throw new NotFoundException('Pagamento não encontrado');

      if (
        notification.trade_no &&
        payment.providerTransactionId &&
        notification.trade_no !== payment.providerTransactionId
      ) {
        throw new BadRequestException('Número de transação Pagsmile não corresponde ao pagamento');
      }
      if (
        notification.currency !== payment.currency
      ) {
        throw new BadRequestException('Moeda da notificação não corresponde ao pagamento');
      }
      if (
        this.amountInCents(notification.amount) !== this.amountInCents(payment.amount)
      ) {
        throw new BadRequestException('Valor da notificação não corresponde ao pagamento');
      }

      if (!this.canTransition(payment.status, targetStatus)) return;
      if (payment.status === targetStatus) return;

      payment.status = targetStatus;
      if (notification.trade_no) payment.providerTransactionId = notification.trade_no;
      await manager.getRepository(Payment).save(payment);
      await this.history.recordPaymentStatus(
        manager,
        payment,
        targetStatus,
        notification.trade_status,
      );
    });

    return { result: 'success' };
  }

  private toResponse(payment: Payment) {
    return {
      id: payment.id,
      orderId: payment.merchantOrderId,
      providerTransactionId: payment.providerTransactionId,
      amount: payment.amount,
      currency: payment.currency,
      subject: payment.subject,
      checkoutUrl: payment.checkoutUrl,
      status: payment.status,
      paymentInstructions: this.paymentInstructions(payment.providerResponse),
      createdAt: payment.createdAt,
      updatedAt: payment.updatedAt,
    };
  }

  private paymentInstructions(response: Record<string, unknown> | null) {
    if (!response) return null;
    const fields = [
      'reference',
      'barcode',
      'qr_code',
      'qr_code_url',
      'qr_code_img',
      'bank_name',
      'bank_no',
      'bank_code',
      'clabe',
      'instruction',
      'wallet_url',
      'app_link_url',
      'provider_owner',
      'provider_owner_document',
      'provider_agency',
      'provider_number',
    ];
    const details = Object.fromEntries(
      fields
        .filter((field) => response[field] !== undefined)
        .map((field) => [field, response[field]]),
    );
    return Object.keys(details).length > 0 ? details : null;
  }

  private mapProviderStatus(providerStatus: string): PaymentStatus | null {
    switch (providerStatus.toUpperCase()) {
      case 'SUCCESS':
        return PaymentStatus.PAID;
      case 'PROCESSING':
        return PaymentStatus.PENDING;
      case 'REFUSED':
      case 'REFUSE_FAILED':
        return PaymentStatus.FAILED;
      case 'REFUNDED':
        return PaymentStatus.REFUNDED;
      case 'CHARGEBACK':
        return PaymentStatus.CHARGEBACK;
      case 'CHARGEBACK_REVERSED':
        return PaymentStatus.PAID;
      case 'CANCEL':
        return PaymentStatus.CANCELLED;
      case 'EXPIRED':
        return PaymentStatus.EXPIRED;
      default:
        return null;
    }
  }

  private canTransition(current: PaymentStatus, next: PaymentStatus): boolean {
    if (current === PaymentStatus.CREATING || current === PaymentStatus.PENDING) return true;
    if (current === PaymentStatus.PAID) {
      return next === PaymentStatus.REFUNDED || next === PaymentStatus.CHARGEBACK;
    }
    return current === PaymentStatus.CHARGEBACK && next === PaymentStatus.PAID;
  }

  private amountInCents(amount: string): bigint {
    if (!/^\d+(\.\d{1,2})?$/.test(amount)) throw new BadRequestException('Valor inválido');
    const [whole, fractional = ''] = amount.split('.');
    return BigInt(whole) * 100n + BigInt(fractional.padEnd(2, '0'));
  }
}
