import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { HistoryModule } from '../history/history.module';
import { Order } from '../orders/entities/order.entity';
import { User } from '../users/entities/user.entity';
import { Payment } from './entities/payment.entity';
import { PAYMENT_GATEWAY } from './gateways/payment-gateway.interface';
import { PagsmileGateway } from './gateways/pagsmile.gateway';
import { PagsmileMockService } from './gateways/pagsmile-mock.service';
import { PaymentsService } from './payments.service';
import { PaymentsController } from './payments.controller';
import { PagsmileWebhookController } from './pagsmile-webhook.controller';

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forFeature([Payment, User, Order]),
    AuthModule,
    HistoryModule,
  ],
  controllers: [PaymentsController, PagsmileWebhookController],
  providers: [
    PaymentsService,
    PagsmileGateway,
    PagsmileMockService,
    {
      provide: PAYMENT_GATEWAY,
      inject: [ConfigService, PagsmileGateway, PagsmileMockService],
      useFactory: (
        config: ConfigService,
        pagsmile: PagsmileGateway,
        mock: PagsmileMockService,
      ) => config.get<string>('PAGSMILE_MOCK')?.toLowerCase() === 'true' ? mock : pagsmile,
    },
  ],
})
export class PaymentsModule {}
