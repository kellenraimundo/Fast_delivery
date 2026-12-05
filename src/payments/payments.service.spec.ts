import { Repository } from 'typeorm';
import { HistoryService } from '../history/history.service';
import { Order, OrderStatus } from '../orders/entities/order.entity';
import { Payment, PaymentStatus } from './entities/payment.entity';
import { PaymentGateway } from './gateways/payment-gateway.interface';
import { PaymentsService } from './payments.service';

describe('PaymentsService webhook', () => {
  it('confirms a payment and records the notification only once', async () => {
    const payment: Payment = {
      id: 'payment-id',
      user: { id: 'user-id' } as never,
      order: { id: 'order-id', status: OrderStatus.PAYMENT_PENDING } as Order,
      merchantOrderId: 'FDORDER123',
      providerTransactionId: 'PS123',
      amount: '49.90',
      currency: 'BRL',
      subject: 'Pedido ORD123',
      checkoutUrl: 'https://pagsmile.com/mock/checkout/PS123',
      status: PaymentStatus.PENDING,
      providerResponse: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const paymentRepository = {
      findOne: jest.fn(async () => payment),
      save: jest.fn(async (entity) => entity),
    };
    const orderRepository = {
      save: jest.fn(async (entity) => entity),
    };
    const manager = {
      getRepository: jest.fn((entity: typeof Payment | typeof Order) =>
        entity === Payment ? paymentRepository : orderRepository,
      ),
    };
    const payments = {
      manager: {
        transaction: jest.fn(async (callback: (value: typeof manager) => Promise<unknown>) => callback(manager)),
      },
    };
    const gateway: PaymentGateway = {
      createPayin: jest.fn(),
      verifyWebhookSignature: jest.fn().mockReturnValue(true),
    };
    const history = {
      recordPaymentStatus: jest.fn().mockResolvedValue(undefined),
    } as unknown as HistoryService;
    const service = new PaymentsService(
      payments as unknown as Repository<Payment>,
      {} as Repository<Order>,
      gateway,
      history,
    );
    const event = {
      app_id: 'test_app_id_123456',
      out_trade_no: payment.merchantOrderId,
      trade_no: 'PS123',
      trade_status: 'TRADE_SUCCESS',
      amount: '49.90',
      currency: 'BRL',
      timestamp: String(Math.floor(Date.now() / 1000)),
    };

    await service.processWebhook(event, Buffer.from(JSON.stringify(event)), {
      'pagsmile-signature': 'valid-test-signature',
    });
    await service.processWebhook(event, Buffer.from(JSON.stringify(event)), {
      'pagsmile-signature': 'valid-test-signature',
    });

    expect(payment.status).toBe(PaymentStatus.PAID);
    expect(payment.order?.status).toBe(OrderStatus.PAID);
    expect(history.recordPaymentStatus).toHaveBeenCalledTimes(1);
  });
});
