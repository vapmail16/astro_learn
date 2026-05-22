import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.string().url(),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default('604800'),
  ADMIN_BOOTSTRAP_ENABLED: z.enum(['true', 'false']).default('false'),
  ADMIN_BOOTSTRAP_SECRET: z.string(),
  UPLOAD_DIR: z.string().default('./uploads'),
  MAX_UPLOAD_SIZE_MB: z.string().default('15'),
  PORT: z.string().default('3000'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  BCRYPT_ROUNDS: z.string().default('12'),
});

function validateEnv() {
  try {
    return envSchema.parse(process.env);
  } catch (error) {
    console.error('Environment validation failed:', error);
    throw new Error('Invalid environment configuration');
  }
}

export const env = validateEnv();

export const config = {
  database: {
    url: env.DATABASE_URL,
  },
  jwt: {
    secret: env.JWT_SECRET,
    expiresIn: parseInt(env.JWT_EXPIRES_IN, 10),
  },
  adminBootstrap: {
    enabled: env.ADMIN_BOOTSTRAP_ENABLED === 'true',
    secret: env.ADMIN_BOOTSTRAP_SECRET,
  },
  upload: {
    dir: env.UPLOAD_DIR,
    maxSizeMB: parseInt(env.MAX_UPLOAD_SIZE_MB, 10),
  },
  server: {
    port: parseInt(env.PORT, 10),
    nodeEnv: env.NODE_ENV,
  },
  bcrypt: {
    rounds: parseInt(env.BCRYPT_ROUNDS, 10),
  },
};
