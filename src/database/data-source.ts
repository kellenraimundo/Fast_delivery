import { ConfigModule, ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { getDatabaseOptions } from './database-options';
import { InitialSchema1796400000000 } from './migrations/1796400000000-InitialSchema';
import { History } from '../history/entities/history.entity';
import { OrderItem } from '../orders/entities/order-item.entity';
import { Order } from '../orders/entities/order.entity';
import { Payment } from '../payments/entities/payment.entity';
import { User } from '../users/entities/user.entity';

// Load .env for TypeORM CLI commands, which run outside the Nest application.
ConfigModule.forRoot({ isGlobal: true });

const config = new ConfigService();

export default new DataSource({
  ...getDatabaseOptions(config),
  entities: [User, Order, OrderItem, Payment, History],
  migrations: [InitialSchema1796400000000],
  synchronize: false,
});
