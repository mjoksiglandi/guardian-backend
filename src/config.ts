import 'dotenv/config';

export const CONFIG = {
  PORT: Number(process.env.PORT || 8080),
  DATABASE_URL: process.env.DATABASE_URL || '',
  JWT_SECRET: process.env.JWT_SECRET || 'dev_secret_change_me',
  JWT_EXPIRES: process.env.JWT_EXPIRES || '1d',
  BCRYPT_ROUNDS: Number(process.env.BCRYPT_ROUNDS || 12),
  DEVICE_NS_UUID: process.env.DEVICE_NS_UUID || '6ba7b810-9dad-11d1-80b4-00c04fd430c8'
};

if (!CONFIG.DATABASE_URL) {
  console.error('[CONFIG] DATABASE_URL es requerido');
  process.exit(1);
}
