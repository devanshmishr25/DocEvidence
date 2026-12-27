import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config();

export function normalizeServiceUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (!trimmed || /^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  const useHttp =
    trimmed.startsWith('localhost') ||
    trimmed.startsWith('127.0.0.1') ||
    trimmed.includes(':');
  return `${useHttp ? 'http' : 'https'}://${trimmed}`;
}

export function getAllowedCorsOrigins(
  frontendUrl: string,
  extraCorsOrigins = '',
): string[] {
  const combined = [frontendUrl, ...extraCorsOrigins.split(',')]
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return Array.from(new Set(combined));
}

const optionalBooleanString = z
  .enum(['true', 'false'])
  .optional()
  .transform((v) => (v === undefined ? undefined : v === 'true'));

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.preprocess(
    (v) => v ?? process.env.PORT,
    z.coerce.number().int().min(1).max(65535).default(4000),
  ),
  FRONTEND_URL: z.string().url().default('http://localhost:5173'),
  CORS_ORIGINS: z.string().default(''),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).optional(),
  COOKIE_SECURE: optionalBooleanString,
  RUN_EMBEDDED_WORKER: z
    .string()
    .transform((v) => v === 'true')
    .default('false'),
  DATABASE_URL: z
    .string()
    .min(1)
    .default('postgresql://documind:change_me_postgres_password@localhost:5432/documind?schema=public'),
  REDIS_URL: z.string().min(1).default('redis://localhost:6379'),
  S3_ENDPOINT: z.string().optional(),
  S3_REGION: z.string().min(1).default('us-east-1'),
  S3_FORCE_PATH_STYLE: z
    .string()
    .transform((v) => v !== 'false')
    .default('true'),
  MINIO_ENDPOINT: z.string().default('localhost'),
  MINIO_PORT: z.coerce.number().int().default(9000),
  MINIO_USE_SSL: z
    .string()
    .transform((v) => v === 'true')
    .default('false'),
  MINIO_ACCESS_KEY: z.string().default('documind_minio'),
  MINIO_SECRET_KEY: z.string().default('change_me_minio_secret_key'),
  MINIO_BUCKET: z.string().default('documind-private'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default('change_me_min_32_chars_access_secret_key_dev'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default('change_me_min_32_chars_refresh_secret_key_dev'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_DAYS: z.coerce.number().int().min(1).max(90).default(7),
  WEBHOOK_ENCRYPTION_KEY: z
    .string()
    .min(32)
    .default('change_me_64_hex_webhook_encryption_key_replace_via_setup_script'),
  INTERNAL_SERVICE_TOKEN: z
    .string()
    .min(8)
    .default('change_me_internal_ai_service_shared_secret'),
  AI_SERVICE_URL: z.preprocess(
    (v) => (typeof v === 'string' ? normalizeServiceUrl(v) : v),
    z.string().url().default('http://localhost:8000'),
  ),
  AI_SERVICE_TIMEOUT_MS: z.coerce.number().int().min(1000).default(60000),
  MAX_FILE_SIZE_BYTES: z.coerce.number().int().min(1024).default(15 * 1024 * 1024),
  MAX_FILES_PER_UPLOAD: z.coerce.number().int().min(1).max(20).default(10),
});

export type AppEnv = z.infer<typeof EnvSchema>;

function parseEnv(): AppEnv {
  const result = EnvSchema.safeParse(process.env);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  - ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }

  const parsed = result.data;
  if (parsed.NODE_ENV === 'production') {
    const secretKeys: Array<keyof AppEnv> = [
      'JWT_ACCESS_SECRET',
      'JWT_REFRESH_SECRET',
      'WEBHOOK_ENCRYPTION_KEY',
      'INTERNAL_SERVICE_TOKEN',
      'MINIO_SECRET_KEY',
    ];
    const placeholders = secretKeys.filter((k) =>
      String(parsed[k]).startsWith('change_me_'),
    );
    if (placeholders.length > 0 || parsed.DATABASE_URL.includes('change_me_')) {
      throw new Error(
        `Production startup aborted: placeholder secrets detected in ${placeholders.join(', ')}. Run setup or configure secure values in .env.`,
      );
    }
  }

  return parsed;
}

export const env: AppEnv = parseEnv();
