import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { PassportModule } from '@nestjs/passport';
import { getRepositoryToken } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { HistoryController } from '../src/history/history.controller';
import { History } from '../src/history/entities/history.entity';
import { HistoryService } from '../src/history/history.service';
import { JwtAuthGuard } from '../src/auth/guards/jwt-auth.guard';
import { JwtStrategy } from '../src/auth/strategies/jwt.strategy';
import { UsersService } from '../src/users/users.service';
import { User } from '../src/users/entities/user.entity';
import { OrderItem } from '../src/orders/entities/order-item.entity';
import { Order } from '../src/orders/entities/order.entity';
import { OrdersController } from '../src/orders/orders.controller';
import { OrdersService } from '../src/orders/orders.service';
import { Payment } from '../src/payments/entities/payment.entity';
import { PAYMENT_GATEWAY } from '../src/payments/gateways/payment-gateway.interface';
import { PagsmileMockService } from '../src/payments/gateways/pagsmile-mock.service';
import { PagsmileWebhookController } from '../src/payments/pagsmile-webhook.controller';
import { PaymentsController } from '../src/payments/payments.controller';
import { PaymentsService } from '../src/payments/payments.service';

const JWT_SECRET = 'e2e-test-secret';
const USER_ID = randomUUID();

type EntityConstructor<T> = new (...args: any[]) => T;
type Where = Record<string, unknown>;

class MemoryRepository<T extends Record<string, any>> {
  readonly rows: T[] = [];

  constructor(
    private readonly manager: MemoryDatabase,
    private readonly entity: EntityConstructor<T>,
  ) {}

  create(input: Partial<T>): T {
    return Object.assign(new this.entity(), input);
  }

  async save(value: T | T[]): Promise<T | T[]> {
    if (Array.isArray(value)) {
      const saved: T[] = [];
      for (const entry of value) saved.push(await this.saveOne(entry));
      return saved;
    }
    return this.saveOne(value);
  }

  async find(options: { where?: Where } = {}): Promise<T[]> {
    return this.rows.filter((row) => matches(row, options.where));
  }

  async findOne(options: { where?: Where }): Promise<T | null> {
    return this.rows.find((row) => matches(row, options.where)) ?? null;
  }

  private async saveOne(value: T): Promise<T> {
    const entity = value;
    entity.id ??= randomUUID();
    entity.createdAt ??= new Date();
    entity.updatedAt = new Date();
    const index = this.rows.findIndex((row) => row.id === entity.id);
    if (index < 0) this.rows.push(entity);
    else this.rows[index] = entity;
    return entity;
  }
}

class MemoryDatabase {
  private readonly repositories = new Map<Function, MemoryRepository<any>>();

  readonly manager = {
    transaction: async <T>(work: (manager: any) => Promise<T>) =>
      work(this.manager),
    getRepository: <T extends Record<string, any>>(
      entity: EntityConstructor<T>,
    ) => this.repository(entity),
  };

  repository<T extends Record<string, any>>(entity: EntityConstructor<T>) {
    let repository = this.repositories.get(entity);
    if (!repository) {
      repository = new MemoryRepository(this, entity);
      this.repositories.set(entity, repository);
      Object.assign(repository, { manager: this.manager });
    }
    return repository as MemoryRepository<T> & { manager: typeof this.manager };
  }
}

function matches(
  record: Record<string, any>,
  where: Where | undefined,
): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, expected]) => {
    const actual = record[key];
    if (
      expected &&
      typeof expected === 'object' &&
      !(expected instanceof Date)
    ) {
      if (!actual || typeof actual !== 'object') return false;
      return matches(actual, expected as Where);
    }
    return actual === expected;
  });
}

describe('Payment flow (e2e)', () => {
  let app: INestApplication<App>;
  let moduleFixture: TestingModule;
  let token: string;
  let store: MemoryDatabase;

  beforeAll(async () => {
    store = new MemoryDatabase();
    const userRepository = store.repository(User);
    await userRepository.save(
      userRepository.create({
        id: USER_ID,
        email: 'e2e@example.com',
        fullName: 'E2E Customer',
        passwordHash: 'not-used-in-this-flow',
      }),
    );

    const usersService = {
      findById: (id: string) => userRepository.findOne({ where: { id } }),
    };
    const config = {
      get: (key: string, fallback?: unknown) =>
        ({
          JWT_SECRET,
          PAGSMILE_APP_ID: 'e2e_mock_app',
          PAGSMILE_SECURITY_KEY: 'e2e_mock_secret',
        })[key] ?? fallback,
    };

    moduleFixture = await Test.createTestingModule({
      imports: [
        PassportModule.register({ defaultStrategy: 'jwt' }),
        JwtModule.register({ secret: JWT_SECRET }),
      ],
      controllers: [
        OrdersController,
        PaymentsController,
        PagsmileWebhookController,
        HistoryController,
      ],
      providers: [
        OrdersService,
        PaymentsService,
        HistoryService,
        JwtAuthGuard,
        JwtStrategy,
        PagsmileMockService,
        { provide: ConfigService, useValue: config },
        { provide: UsersService, useValue: usersService },
        { provide: PAYMENT_GATEWAY, useExisting: PagsmileMockService },
        {
          provide: getRepositoryToken(Order),
          useValue: store.repository(Order),
        },
        {
          provide: getRepositoryToken(OrderItem),
          useValue: store.repository(OrderItem),
        },
        {
          provide: getRepositoryToken(Payment),
          useValue: store.repository(Payment),
        },
        {
          provide: getRepositoryToken(History),
          useValue: store.repository(History),
        },
      ],
    }).compile();

    app = moduleFixture.createNestApplication({ rawBody: true });
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();
    token = await moduleFixture.get(JwtService).signAsync({
      sub: USER_ID,
      email: 'e2e@example.com',
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('creates an order, creates a mock payment, applies the signed webhook once, and exposes PAID state', async () => {
    const orderResponse = await request(app.getHttpServer())
      .post('/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        currency: 'BRL',
        items: [{ name: 'Combo almoço', unitPrice: '24.90', quantity: 2 }],
      })
      .expect(201);
    const orderId = orderResponse.body.orderId as string;
    expect(orderResponse.body).toMatchObject({
      totalAmount: '49.80',
      currency: 'BRL',
      status: 'CREATED',
    });

    const paymentResponse = await request(app.getHttpServer())
      .post('/payments')
      .set('Authorization', `Bearer ${token}`)
      .send({
        orderId,
        returnUrl: 'https://shop.example.test/return',
        method: 'PIX',
        customer: { identifyNumber: '529.982.247-25' },
      })
      .expect(201);
    const paymentId = paymentResponse.body.id as string;
    const callback = paymentResponse.body.mockWebhook as {
      body: string;
      headers: { 'Pagsmile-Signature': string };
    };
    expect(paymentResponse.body.status).toBe('PENDING');
    expect(callback).toBeDefined();

    const webhookPath = '/webhooks/pagsmile';
    const postWebhook = () =>
      request(app.getHttpServer())
        .post(webhookPath)
        .set('Content-Type', 'application/json')
        .set('Pagsmile-Signature', callback.headers['Pagsmile-Signature'])
        .send(callback.body)
        .expect(200)
        .expect({ result: 'success' });

    await postWebhook();
    await postWebhook();

    const finalPayment = await request(app.getHttpServer())
      .get(`/payments/${paymentId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const finalOrder = await request(app.getHttpServer())
      .get(`/orders/${orderId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const history = await request(app.getHttpServer())
      .get('/history')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(finalPayment.body.status).toBe('PAID');
    expect(finalOrder.body.status).toBe('PAID');
    expect(history.body).toHaveLength(1);
    expect(history.body[0].type).toBe('PAYMENT_CONFIRMED');
  });
});
