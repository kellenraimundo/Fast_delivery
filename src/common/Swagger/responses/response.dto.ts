import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentStatus } from '../../../payments/entities/payment.entity';
import { OrderStatus } from '../../../orders/entities/order.entity';

export class ErrorResponseDto {
  @ApiProperty({
    type: Number,
    minimum: 400,
    maximum: 599,
    description: 'Código HTTP retornado',
  })
  statusCode: number;

  @ApiProperty({ example: 'Dados inválidos' })
  message: string | string[];

  @ApiProperty({ example: 'Bad Request' })
  error: string;
}

export class AuthUserResponseDto {
  @ApiProperty({
    format: 'uuid',
    example: '2d2f2a20-58eb-4e79-93d2-88a733568621',
  })
  id: string;

  @ApiProperty({ example: 'ana@example.com' })
  email: string;

  @ApiProperty({ example: 'Ana Silva' })
  fullName: string;
}

export class AuthTokenResponseDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken: string;

  @ApiProperty({ example: 'Bearer' })
  tokenType: string;

  @ApiProperty({ type: AuthUserResponseDto })
  user: AuthUserResponseDto;
}

export class UserProfileResponseDto extends AuthUserResponseDto {}

export class OrderItemResponseDto {
  @ApiProperty({
    format: 'uuid',
    example: 'a89db7dd-e0ad-4729-a775-82a08b04ba78',
  })
  id: string;

  @ApiProperty({ example: 'Combo almoço' })
  name: string;

  @ApiProperty({ example: '24.90' })
  unitPrice: string;

  @ApiProperty({ example: 2 })
  quantity: number;

  @ApiProperty({ example: '49.80' })
  lineTotal: string;
}

export class OrderResponseDto {
  @ApiProperty({
    format: 'uuid',
    example: '29611942-8e90-49f9-a4a6-79a2a6a9434a',
  })
  orderId: string;

  @ApiProperty({ example: 'ORD1D4E83426CA84AC0AB062592F9D0D070' })
  orderNumber: string;

  @ApiProperty({ enum: OrderStatus, example: OrderStatus.CREATED })
  status: OrderStatus;

  @ApiProperty({ example: '49.80' })
  totalAmount: string;

  @ApiProperty({ example: 'BRL' })
  currency: string;

  @ApiProperty({ type: [OrderItemResponseDto] })
  items: OrderItemResponseDto[];

  @ApiProperty({ format: 'date-time', example: '2026-12-04T18:30:00.000Z' })
  createdAt: Date;

  @ApiProperty({ format: 'date-time', example: '2026-12-04T18:30:00.000Z' })
  updatedAt: Date;
}

export class MockWebhookHeadersDto {
  @ApiProperty({ example: 't=1796429925,v2=0123456789abcdef...' })
  'Pagsmile-Signature': string;
}

export class MockWebhookResponseDto {
  @ApiProperty({
    type: Object,
    example: { app_id: 'test_app_id', trade_status: 'TRADE_SUCCESS' },
  })
  payload: Record<string, unknown>;

  @ApiProperty({
    example: '{"app_id":"test_app_id","trade_status":"TRADE_SUCCESS"}',
  })
  body: string;

  @ApiProperty({ type: MockWebhookHeadersDto })
  headers: MockWebhookHeadersDto;
}

export class PaymentResponseDto {
  @ApiProperty({
    format: 'uuid',
    example: 'f2eb49d3-88d8-4423-94dd-d47a1f70eab8',
  })
  id: string;

  @ApiProperty({
    format: 'uuid',
    nullable: true,
    example: '29611942-8e90-49f9-a4a6-79a2a6a9434a',
  })
  orderId: string | null;

  @ApiProperty({ example: 'FD7D66BB621D5942BEBF4074AECF515A94' })
  paymentReference: string;

  @ApiProperty({ nullable: true, example: 'PS7ADF674240164079ABD9' })
  providerTransactionId: string | null;

  @ApiProperty({ nullable: true, example: '10000' })
  code: string | null;

  @ApiProperty({ nullable: true, example: 'Success' })
  msg: string | null;

  @ApiProperty({ nullable: true, example: 'PS7ADF674240164079ABD9' })
  trade_no: string | null;

  @ApiProperty({ example: 'FD7D66BB621D5942BEBF4074AECF515A94' })
  out_trade_no: string;

  @ApiProperty({
    nullable: true,
    example: 'https://pagsmile.com/mock/checkout/PS7ADF674240164079ABD9',
  })
  web_url: string | null;

  @ApiProperty({ nullable: true, example: '00020126580014br.gov.bcb.pix...' })
  qr_code: string | null;

  @ApiProperty({ example: '49.80' })
  amount: string;

  @ApiProperty({ example: 'BRL' })
  currency: string;

  @ApiProperty({ example: 'Pedido ORD1D4E83426CA84AC0AB062592F9D0D070' })
  subject: string;

  @ApiProperty({
    nullable: true,
    example: 'https://pagsmile.com/mock/checkout/PS7ADF674240164079ABD9',
  })
  checkoutUrl: string | null;

  @ApiProperty({ enum: PaymentStatus, example: PaymentStatus.PENDING })
  status: PaymentStatus;

  @ApiProperty({
    type: Object,
    nullable: true,
    example: { qr_code: '00020126580014br.gov.bcb.pix...' },
  })
  paymentInstructions: Record<string, unknown> | null;

  @ApiPropertyOptional({ type: MockWebhookResponseDto })
  mockWebhook?: MockWebhookResponseDto;

  @ApiProperty({ format: 'date-time', example: '2026-12-04T18:30:00.000Z' })
  createdAt: Date;

  @ApiProperty({ format: 'date-time', example: '2026-12-04T18:30:00.000Z' })
  updatedAt: Date;
}

export class HistoryResponseDto {
  @ApiProperty({
    format: 'uuid',
    example: '6bd23290-0992-428f-91af-64e1395d6db8',
  })
  id: string;

  @ApiProperty({
    example:
      'FD7D66BB621D5942BEBF4074AECF515A94:TRADE_SUCCESS:PS7ADF674240164079ABD9',
  })
  eventKey: string;

  @ApiProperty({ example: 'PAYMENT_CONFIRMED' })
  type: string;

  @ApiProperty({
    example: 'Pagamento FD7D66BB621D5942BEBF4074AECF515A94 confirmado',
  })
  message: string;

  @ApiProperty({
    type: Object,
    nullable: true,
    example: {
      provider: 'pagsmile',
      providerStatus: 'TRADE_SUCCESS',
      status: 'PAID',
    },
  })
  metadata: Record<string, unknown> | null;

  @ApiProperty({ format: 'date-time', example: '2026-12-04T18:30:00.000Z' })
  createdAt: Date;
}

export class WebhookAckResponseDto {
  @ApiProperty({ example: 'success' })
  result: string;
}
