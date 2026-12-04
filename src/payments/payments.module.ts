import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { HistoryModule } from '../history/history.module';
import { Order } from '../orders/entities/order.entity';
import { User } from '../users/entities/user.entity';
import { Payment } from './entities/payment.entity';
import { PAYMENT_GATEWAY } from './gateways/payment-gateway.interface';
import { PagsmileGateway } from './gateways/pagsmile.gateway';
import { PaymentsService } from './payments.service';
import { PaymentsController } from './payments.controller';

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forFeature([Payment, User, Order]),
    AuthModule,
    HistoryModule,
  ],
  controllers: [PaymentsController],
  providers: [
    PaymentsService,
    PagsmileGateway,
    { provide: PAYMENT_GATEWAY, useExisting: PagsmileGateway },
  ],
})
export class PaymentsModule {}
