import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { Order, OrderStatus } from '../orders/entities/order.entity';
import { OrderItem } from '../orders/entities/order-item.entity';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PagsmileNotificationDto } from './dto/pagsmile-notification.dto';
import { Payment, PaymentStatus } from './entities/payment.entity';
import { HistoryService } from '../history/history.service';
import { PAYMENT_GATEWAY } from './gateways/payment-gateway.interface';
import { GatewayOutcomeUnknownException } from './gateways/gateway-outcome-unknown.exception';
import type {
  GatewayPaymentResult,
  PaymentGateway,
} from './gateways/payment-gateway.interface';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectRepository(Payment) private readonly payments: Repository<Payment>,
    @InjectRepository(Order) private readonly orders: Repository<Order>,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
    private readonly history: HistoryService,
  ) {}

  async create(userId: string, input: CreatePaymentDto) {
    const { payment, user, itemSummary } = await this.payments.manager.transaction(async (manager) => {
      const order = await manager.getRepository(Order).findOne({
        where: { id: input.orderId, user: { id: userId } },
        lock: { mode: 'pessimistic_write', tables: ['orders'] },
      });
      if (!order) throw new NotFoundException('Pedido não encontrado');
      const user = await manager.getRepository(User).findOne({ where: { id: userId } });
      if (!user) throw new NotFoundException('Usuário não encontrado');
      if (order.status !== OrderStatus.CREATED) {
        throw new ConflictException('O pedido já possui um pagamento em andamento ou foi finalizado');
      }

      const items = await manager.getRepository(OrderItem).find({
        where: { order: { id: order.id } },
      });
      if (items.length === 0) throw new BadRequestException('O pedido não possui itens');

      order.status = OrderStatus.PAYMENT_PENDING;
      await manager.getRepository(Order).save(order);
      const payment = manager.getRepository(Payment).create({
        user,
        order,
        merchantOrderId: `FD${randomUUID().replaceAll('-', '').toUpperCase()}`,
        amount: order.totalAmount,
        currency: order.currency,
        subject: `Pedido ${order.orderNumber}`,
        status: PaymentStatus.CREATING,
      });
      await manager.getRepository(Payment).save(payment);
      return {
        payment,
        user,
        itemSummary: items.map((item) => `${item.name} x${item.quantity}`).join(', ').slice(0, 255),
      };
    });

    let gatewayResult: GatewayPaymentResult;
    try {
      gatewayResult = await this.gateway.createPayin({
        orderId: payment.merchantOrderId,
        userId,
        amount: payment.amount,
        currency: payment.currency,
        subject: payment.subject,
        content: input.content || itemSummary,
        method: input.method,
        returnUrl: input.returnUrl,
        customer: {
          name: user.fullName,
          email: user.email,
          identifyNumber: input.customer.identifyNumber,
        },
      });
    } catch (error) {
      // On timeouts the provider may have created the order and still send a webhook.
      if (!(error instanceof GatewayOutcomeUnknownException)) {
        await this.payments.manager.transaction(async (manager) => {
          const current = await manager.getRepository(Payment).findOne({
            where: { id: payment.id },
            relations: { order: true },
            lock: { mode: 'pessimistic_write', tables: ['payments'] },
          });
          if (current?.status === PaymentStatus.CREATING) {
            current.status = PaymentStatus.FAILED;
            await manager.getRepository(Payment).save(current);
            if (current.order?.status === OrderStatus.PAYMENT_PENDING) {
              current.order.status = OrderStatus.CREATED;
              await manager.getRepository(Order).save(current.order);
            }
          }
        });
      }
      throw error;
    }

    const updated = await this.payments.manager.transaction(async (manager) => {
      const current = await manager.getRepository(Payment).findOne({
        where: { id: payment.id },
        relations: { order: true },
        lock: { mode: 'pessimistic_write', tables: ['payments'] },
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
      relations: { order: true },
      order: { createdAt: 'DESC' },
    });
    return payments.map((payment) => this.toResponse(payment));
  }

  async findOneForUser(id: string, userId: string) {
    const payment = await this.payments.findOne({
      where: { id, user: { id: userId } },
      relations: { order: true },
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
        relations: { user: true, order: true },
        lock: { mode: 'pessimistic_write', tables: ['payments'] },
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
      if (payment.order) {
        payment.order.status = this.mapOrderStatus(targetStatus, payment.order.status);
        await manager.getRepository(Order).save(payment.order);
      }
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
    const mockWebhook = payment.providerResponse?.mock_webhook;
    const providerResponse = payment.providerResponse ?? {};
    return {
      id: payment.id,
      orderId: payment.order?.id ?? null,
      paymentReference: payment.merchantOrderId,
      providerTransactionId: payment.providerTransactionId,
      code: providerResponse.code ?? null,
      msg: providerResponse.msg ?? null,
      trade_no: providerResponse.trade_no ?? payment.providerTransactionId,
      out_trade_no: providerResponse.out_trade_no ?? payment.merchantOrderId,
      web_url: payment.checkoutUrl,
      qr_code: providerResponse.qr_code ?? null,
      amount: payment.amount,
      currency: payment.currency,
      subject: payment.subject,
      checkoutUrl: payment.checkoutUrl,
      status: payment.status,
      paymentInstructions: this.paymentInstructions(payment.providerResponse),
      ...(mockWebhook ? { mockWebhook } : {}),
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

  private mapOrderStatus(paymentStatus: PaymentStatus, current: OrderStatus): OrderStatus {
    switch (paymentStatus) {
      case PaymentStatus.PAID:
        return OrderStatus.PAID;
      case PaymentStatus.REFUNDED:
        return OrderStatus.REFUNDED;
      case PaymentStatus.CHARGEBACK:
        return OrderStatus.CHARGEBACK;
      case PaymentStatus.FAILED:
      case PaymentStatus.CANCELLED:
      case PaymentStatus.EXPIRED:
        return current === OrderStatus.PAYMENT_PENDING ? OrderStatus.CREATED : current;
      default:
        return current;
    }
  }

  private mapProviderStatus(providerStatus: string): PaymentStatus | null {
    switch (providerStatus.toUpperCase()) {
      case 'SUCCESS':
      case 'TRADE_SUCCESS':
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
