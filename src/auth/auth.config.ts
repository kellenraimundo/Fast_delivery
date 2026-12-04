import { ConfigService } from '@nestjs/config';

const LOCAL_JWT_SECRET = 'local-only-secret-change-before-deploying';

export function getJwtSecret(config: ConfigService): string {
  const secret = config.get<string>('JWT_SECRET');
  if (secret) return secret;

  if (config.get<string>('NODE_ENV') !== 'production') {
    return LOCAL_JWT_SECRET;
  }

  throw new Error('JWT_SECRET must be configured when NODE_ENV=production');
}
