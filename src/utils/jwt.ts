import { SignJWT, jwtVerify } from 'jose';
import { CONFIG } from '../config.js';

const key = new TextEncoder().encode(CONFIG.JWT_SECRET);

export async function signJWT(payload: object) {
  return await new SignJWT(payload as any)
    .setProtectedHeader({ alg: 'HS256' })
    .setExpirationTime(CONFIG.JWT_EXPIRES)
    .sign(key);
}

export async function verifyJWT(token: string) {
  const { payload } = await jwtVerify(token, key);
  return payload as any;
}
