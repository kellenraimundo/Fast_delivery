import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { GatewayOutcomeUnknownException } from './gateway-outcome-unknown.exception';
import { verifyPagsmileSignature } from './pagsmile-signature';
import {
  CreateGatewayPayment,
  GatewayPaymentResult,
  PaymentGateway,
} from './payment-gateway.interface';

interface PagsmileCreateResponse extends Record<string, unknown> {
  code?: string | number;
  msg?: string;
  out_trade_no?: string;
  trade_no?: string;
  web_url?: string;
  pay_url?: string;
}

@Injectable()
export class PagsmileGateway implements PaymentGateway {
  private readonly appId: string;
  private readonly appSecret: string;
  private readonly baseUrl: string;
  private readonly notifyUrl: string;
  private readonly region: string;

  constructor(config: ConfigService) {
    this.appId = config.get<string>('PAGSMILE_APP_ID') || config.get<string>('PAGSMILE_MERCHANT_ID') || '';
    this.appSecret = config.get<string>('PAGSMILE_SECURITY_KEY') || config.get<string>('PAGSMILE_SECRET_KEY') || '';
    this.baseUrl = (config.get<string>('PAGSMILE_BASE_URL') || 'https://gateway-test.pagsmile.com').replace(/\/$/, '');
    this.notifyUrl = config.get<string>('PAGSMILE_NOTIFY_URL') || '';
    this.region = config.get<string>('PAGSMILE_REGION') || '';
  }

  async createPayin(input: CreateGatewayPayment): Promise<GatewayPaymentResult> {
    this.assertConfigured();

    const payload: Record<string, string | string[]> = {
      app_id: this.appId,
      timestamp: this.providerTimestamp(),
      out_trade_no: input.orderId,
      order_amount: input.amount,
      order_currency: input.currency,
      buyer_id: input.userId,
      subject: input.subject,
      content: input.content || input.subject,
      notify_url: this.notifyUrl,
      return_url: input.returnUrl,
      trade_type: 'WEB',
      timeout_express: '90m',
    };
    if (input.method) payload.method = input.method;
    if (this.region) payload.regions = [this.region];

    const authorization = Buffer.from(`${this.appId}:${this.appSecret}`).toString('base64');

    let data: PagsmileCreateResponse;
    let statusCode: number;
    try {
      const response = await axios.post<PagsmileCreateResponse>(
        `${this.baseUrl}/trade/create`,
        payload,
        {
          timeout: 15_000,
          validateStatus: () => true,
          headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${authorization}`,
        },
        },
      );
      data = response.data;
      statusCode = response.status;
    } catch {
      throw new GatewayOutcomeUnknownException('Não foi possível conectar ao gateway Pagsmile');
    }

    if (statusCode >= 400 || String(data.code) !== '10000') {
      throw new BadGatewayException({
        message: 'O gateway Pagsmile não aceitou o pagamento',
        providerCode: data.code,
        providerMessage: data.msg,
      });
    }

    if (data.out_trade_no !== input.orderId) {
      throw new GatewayOutcomeUnknownException('O gateway Pagsmile retornou um pedido diferente');
    }

    return {
      transactionId: typeof data.trade_no === 'string' ? data.trade_no : null,
      checkoutUrl:
        typeof data.web_url === 'string'
          ? data.web_url
          : typeof data.pay_url === 'string'
            ? data.pay_url
            : null,
      response: data,
    };
  }

  verifyWebhookSignature(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>,
    notificationAppId?: string,
  ): boolean {
    const header = (key: string) => {
      const value = headers[key] ?? headers[key.toLowerCase()];
      return Array.isArray(value) ? value[0] : value;
    };
    return verifyPagsmileSignature(
      rawBody,
      header('pagsmile-signature'),
      this.appSecret,
      this.appId,
      notificationAppId,
    );
  }

  private providerTimestamp(): string {
    return new Date().toISOString().slice(0, 19).replace('T', ' ');
  }

  private assertConfigured(): void {
    if (!this.appId || !this.appSecret || !this.notifyUrl) {
      throw new ServiceUnavailableException(
        'Configure PAGSMILE_APP_ID, PAGSMILE_SECRET_KEY e PAGSMILE_NOTIFY_URL',
      );
    }
  }
}
