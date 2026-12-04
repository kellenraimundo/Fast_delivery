import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { GatewayOutcomeUnknownException } from './gateway-outcome-unknown.exception';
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
    this.appSecret = config.get<string>('PAGSMILE_SECRET_KEY') || '';
    this.baseUrl = (config.get<string>('PAGSMILE_BASE_URL') || 'https://gateway-test.pagsmile.com').replace(/\/$/, '');
    this.notifyUrl = config.get<string>('PAGSMILE_NOTIFY_URL') || '';
    this.region = config.get<string>('PAGSMILE_REGION') || '';
  }

  async createPayment(input: CreateGatewayPayment): Promise<GatewayPaymentResult> {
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

    const body = JSON.stringify(payload);
    const authorization = Buffer.from(`${this.appId}:${this.appSecret}`).toString('base64');

    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/trade/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Basic ${authorization}`,
        },
        body,
        signal: AbortSignal.timeout(15_000),
      });
    } catch {
      throw new GatewayOutcomeUnknownException('Não foi possível conectar ao gateway Pagsmile');
    }

    let data: PagsmileCreateResponse;
    try {
      data = (await response.json()) as PagsmileCreateResponse;
    } catch {
      throw new GatewayOutcomeUnknownException('Resposta inválida recebida do gateway Pagsmile');
    }

    if (!response.ok || String(data.code) !== '10000') {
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
    if (!this.appId || !this.appSecret) return false;
    const header = (key: string) => {
      const value = headers[key] ?? headers[key.toLowerCase()];
      return Array.isArray(value) ? value[0] : value;
    };
    const signatureHeader = header('pagsmile-signature');
    if (!signatureHeader || notificationAppId !== this.appId) return false;
    const parts = Object.fromEntries(
      signatureHeader.split(',').map((part) => {
        const separator = part.indexOf('=');
        return separator === -1
          ? ['', '']
          : [part.slice(0, separator).trim(), part.slice(separator + 1).trim()];
      }),
    );
    const timestamp = parts.t;
    const signature = parts.v2;
    if (
      !timestamp ||
      !/^\d+$/.test(timestamp) ||
      !signature ||
      !/^[a-f\d]{64}$/i.test(signature) ||
      Math.abs(Math.floor(Date.now() / 1000) - Number(timestamp)) > 300
    ) return false;

    const expected = createHmac('sha256', this.appSecret).update(rawBody).digest();
    let actual: Buffer;
    try {
      actual = Buffer.from(signature, 'hex');
    } catch {
      return false;
    }
    return actual.length === expected.length && timingSafeEqual(actual, expected);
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
