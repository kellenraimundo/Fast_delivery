import { ConfigService } from '@nestjs/config';

export function getDatabaseOptions(config: ConfigService) {
  const connectionString = config.get<string>('DATABASE_URL')?.trim();

  if (connectionString) {
    return {
      type: 'postgres' as const,
      url: connectionString,
    };
  }

  return {
    type: 'postgres' as const,
    host: config.get<string>('DB_HOST') || 'localhost',
    port: Number(config.get<string>('DB_PORT') || 5432),
    username: config.get<string>('DB_USERNAME') || 'postgres',
    password: config.get<string>('DB_PASSWORD') || 'postgres',
    database: config.get<string>('DB_DATABASE') || 'fast_delivery',
  };
}
