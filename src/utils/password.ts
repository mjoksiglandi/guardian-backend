import bcrypt from 'bcryptjs';
import { CONFIG } from '../config.js';

export async function hashPassword(plain: string) {
  const salt = await bcrypt.genSalt(CONFIG.BCRYPT_ROUNDS);
  return bcrypt.hash(plain, salt);
}

export async function verifyPassword(plain: string, hash: string) {
  return bcrypt.compare(plain, hash);
}
