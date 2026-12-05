import { createHmac, timingSafeEqual } from 'node:crypto';

export function createPagsmileSignature(rawBody: Buffer, secret: string, timestamp = Math.floor(Date.now() / 1000)) {
  const value = String(timestamp);
  const signature = createHmac('sha256', secret).update(rawBody).digest('hex');
  return `t=${value},v2=${signature}`;
}

export function verifyPagsmileSignature(
  rawBody: Buffer,
  signatureHeader: string | undefined,
  secret: string,
  expectedAppId: string,
  notificationAppId: string | undefined,
): boolean {
  if (!signatureHeader || !secret || !expectedAppId || notificationAppId !== expectedAppId) {
    return false;
  }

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
  ) {
    return false;
  }

  const expected = createHmac('sha256', secret).update(rawBody).digest();
  const actual = Buffer.from(signature, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
