export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');

export interface CreateGatewayPayment {
  orderId: string;
  userId: string;
  amount: string;
  currency: string;
  subject: string;
  content?: string;
  method?: string;
  returnUrl: string;
}

export interface GatewayPaymentResult {
  transactionId: string | null;
  checkoutUrl: string | null;
  response: Record<string, unknown>;
}

export interface PaymentGateway {
  createPayment(input: CreateGatewayPayment): Promise<GatewayPaymentResult>;
  verifyWebhookSignature(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>,
    appId?: string,
  ): boolean;
}
