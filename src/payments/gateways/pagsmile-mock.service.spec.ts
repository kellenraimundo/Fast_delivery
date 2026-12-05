import { ConfigService } from '@nestjs/config';
import { CreateGatewayPayment } from './payment-gateway.interface';
import { PagsmileMockService } from './pagsmile-mock.service';

describe('PagsmileMockService', () => {
  const appId = 'test_app_id_123456';
  const securityKey = 'test_secret_key_abcdef';
  const config = {
    get: (key: string) => ({
      PAGSMILE_APP_ID: appId,
      PAGSMILE_SECURITY_KEY: securityKey,
    })[key],
  } as unknown as ConfigService;

  it('creates a PIX payin response and a valid signed webhook payload', async () => {
    const gateway = new PagsmileMockService(config);
    const input: CreateGatewayPayment = {
      orderId: 'FDORDER123',
      userId: 'user-id',
      amount: '49.90',
      currency: 'BRL',
      subject: 'Pedido ORD123',
      method: 'PIX',
      returnUrl: 'https://shop.example.com/return',
      customer: {
        name: 'Ana Silva',
        email: 'ana@example.com',
        identifyNumber: '529.982.247-25',
      },
    };

    const result = await gateway.createPayin(input);
    const webhook = result.response.mock_webhook as {
      payload: { app_id: string; trade_status: string };
      body: string;
      headers: Record<string, string>;
    };

    expect(result.response.code).toBe('10000');
    expect(result.response.out_trade_no).toBe(input.orderId);
    expect(result.response.qr_code).toBeDefined();
    expect(result.checkoutUrl).toContain('/mock/checkout/');
    expect(webhook.payload.trade_status).toBe('TRADE_SUCCESS');
    expect(
      gateway.verifyWebhookSignature(Buffer.from(webhook.body), webhook.headers, webhook.payload.app_id),
    ).toBe(true);
    expect(
      gateway.verifyWebhookSignature(Buffer.from(`${webhook.body} `), webhook.headers, webhook.payload.app_id),
    ).toBe(false);
  });
});
