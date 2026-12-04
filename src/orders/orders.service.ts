import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { CreateOrderDto } from './dto/create-order.dto';
import { Order, OrderStatus } from './entities/order.entity';
import { OrderItem } from './entities/order-item.entity';

const MAX_ORDER_CENTS = 999_999_999_999n;

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order) private readonly orders: Repository<Order>,
    @InjectRepository(OrderItem) private readonly items: Repository<OrderItem>,
  ) {}

  async create(userId: string, input: CreateOrderDto) {
    const order = this.orders.create({
      orderNumber: `ORD${randomUUID().replaceAll('-', '').toUpperCase()}`,
      user: { id: userId } as User,
      currency: input.currency,
      status: OrderStatus.CREATED,
      totalAmount: '0.00',
    });

    let totalCents = 0n;
    const orderItems = input.items.map((item) => {
      const unitPriceCents = this.toCents(item.unitPrice);
      if (unitPriceCents <= 0n) throw new BadRequestException('O preço unitário deve ser maior que zero');
      const lineTotalCents = unitPriceCents * BigInt(item.quantity);
      totalCents += lineTotalCents;
      if (totalCents > MAX_ORDER_CENTS) {
        throw new BadRequestException('O total do pedido excede o limite permitido');
      }
      return {
        name: item.name,
        unitPrice: this.fromCents(unitPriceCents),
        quantity: item.quantity,
        lineTotal: this.fromCents(lineTotalCents),
      };
    });
    order.totalAmount = this.fromCents(totalCents);

    await this.orders.manager.transaction(async (manager) => {
      const savedOrder = await manager.getRepository(Order).save(order);
      const itemsWithOrder = orderItems.map((item) =>
        manager.getRepository(OrderItem).create({ ...item, order: savedOrder }),
      );
      await manager.getRepository(OrderItem).save(itemsWithOrder);
    });

    const created = await this.orders.findOne({
      where: { id: order.id, user: { id: userId } },
      relations: { items: true },
    });
    if (!created) throw new NotFoundException('Pedido não encontrado');
    return this.toResponse(created);
  }

  async findAllForUser(userId: string) {
    const orders = await this.orders.find({
      where: { user: { id: userId } },
      relations: { items: true },
      order: { createdAt: 'DESC' },
    });
    return orders.map((order) => this.toResponse(order));
  }

  async findOneForUser(id: string, userId: string) {
    const order = await this.orders.findOne({
      where: { id, user: { id: userId } },
      relations: { items: true },
    });
    if (!order) throw new NotFoundException('Pedido não encontrado');
    return this.toResponse(order);
  }

  private toResponse(order: Order) {
    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      totalAmount: order.totalAmount,
      currency: order.currency,
      items: (order.items ?? []).map((item) => ({
        id: item.id,
        name: item.name,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        lineTotal: item.lineTotal,
      })),
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    };
  }

  private toCents(value: string): bigint {
    if (!/^\d{1,10}(\.\d{1,2})?$/.test(value)) {
      throw new BadRequestException('Preço unitário inválido');
    }
    const [whole, fraction = ''] = value.split('.');
    return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  }

  private fromCents(value: bigint): string {
    return `${value / 100n}.${(value % 100n).toString().padStart(2, '0')}`;
  }
}
