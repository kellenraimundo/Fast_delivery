import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { CreateGatewayPayment, GatewayPaymentResult, PaymentGateway } from './payment-gateway.interface';
import { createPagsmileSignature, verifyPagsmileSignature } from './pagsmile-signature';

@Injectable()
export class PagsmileMockService implements PaymentGateway {
  private readonly appId: string;
  private readonly securityKey: string;

  constructor(config: ConfigService) {
    this.appId = config.get<string>('PAGSMILE_APP_ID') || config.get<string>('PAGSMILE_MERCHANT_ID') || '';
    this.securityKey = config.get<string>('PAGSMILE_SECURITY_KEY') || config.get<string>('PAGSMILE_SECRET_KEY') || '';
  }

  async createPayin(input: CreateGatewayPayment): Promise<GatewayPaymentResult> {
    if (!this.appId || !this.securityKey) {
      throw new ServiceUnavailableException('Configure PAGSMILE_APP_ID e PAGSMILE_SECURITY_KEY para usar o mock');
    }

    const tradeNo = `PS${randomUUID().replaceAll('-', '').slice(0, 20).toUpperCase()}`;
    const timestamp = String(Math.floor(Date.now() / 1000));
    const notification = {
      app_id: this.appId,
      trade_no: tradeNo,
      out_trade_no: input.orderId,
      trade_status: 'TRADE_SUCCESS',
      amount: input.amount,
      currency: input.currency,
      method: input.method ?? 'PIX',
      timestamp,
    };
    const webhookBody = JSON.stringify(notification);
    const webhookSignature = createPagsmileSignature(Buffer.from(webhookBody, 'utf8'), this.securityKey, Number(timestamp));
    const output: Record<string, unknown> = {
      code: '10000',
      msg: 'Success',
      trade_no: tradeNo,
      out_trade_no: input.orderId,
      web_url: `https://pagsmile.com/mock/checkout/${tradeNo}`,
      mock_webhook: {
        payload: notification,
        body: webhookBody,
        headers: { 'Pagsmile-Signature': webhookSignature },
      },
    };
    if (notification.method === 'PIX') {
      output.qr_code = '00020126580014br.gov.bcb.pix0136mock-pix-key-pagsmile5204000053039865802BR';
    }

    return {
      transactionId: tradeNo,
      checkoutUrl: output.web_url as string,
      response: output,
    };
  }

  verifyWebhookSignature(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>,
    appId?: string,
  ): boolean {
    const signature = headers['pagsmile-signature'] ?? headers['Pagsmile-Signature'];
    return verifyPagsmileSignature(
      rawBody,
      Array.isArray(signature) ? signature[0] : signature,
      this.securityKey,
      this.appId,
      appId,
    );
  }
}
