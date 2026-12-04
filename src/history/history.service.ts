import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Payment, PaymentStatus } from '../payments/entities/payment.entity';
import { User } from '../users/entities/user.entity';
import { History } from './entities/history.entity';

@Injectable()
export class HistoryService {
  constructor(@InjectRepository(History) private readonly history: Repository<History>) {}

  async recordPaymentStatus(
    manager: EntityManager,
    payment: Payment,
    status: PaymentStatus,
    providerStatus: string,
  ): Promise<void> {
    const type = this.getEventType(status);
    const eventKey = `${payment.merchantOrderId}:${providerStatus}:${payment.providerTransactionId ?? ''}`;
    const entry = manager.getRepository(History).create({
      user: payment.user,
      payment,
      eventKey,
      type,
      message: this.getMessage(payment, status),
      metadata: { provider: 'pagsmile', providerStatus, status },
    });
    await manager.getRepository(History).save(entry);
  }

  findAllForUser(userId: string): Promise<History[]> {
    return this.history.find({
      where: { user: { id: userId } },
      order: { createdAt: 'DESC' },
    });
  }

  async findOneForUser(id: string, userId: string): Promise<History> {
    const entry = await this.history.findOne({
      where: { id, user: { id: userId } },
    });
    if (!entry) throw new NotFoundException('Notificação não encontrada');
    return entry;
  }

  private getEventType(status: PaymentStatus): string {
    if (status === PaymentStatus.PAID) return 'PAYMENT_CONFIRMED';
    if (status === PaymentStatus.REFUNDED) return 'PAYMENT_REFUNDED';
    return `PAYMENT_${status}`;
  }

  private getMessage(payment: Payment, status: PaymentStatus): string {
    if (status === PaymentStatus.PAID) return `Pagamento ${payment.merchantOrderId} confirmado`;
    if (status === PaymentStatus.REFUNDED) return `Pagamento ${payment.merchantOrderId} reembolsado`;
    return `Pagamento ${payment.merchantOrderId}: ${status.toLowerCase()}`;
  }
}
