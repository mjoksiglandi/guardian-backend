import type { Request, Response, NextFunction } from 'express';
import { parse } from 'cookie';
import { verifyJWT } from '../utils/jwt.js';

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const cookies = parse(req.headers.cookie || '');
    const token = cookies['auth'];
    if (!token) return res.status(401).json({ ok: false, error: 'unauthorized' });
    const payload = await verifyJWT(token);
    (req as any).user = payload;
    next();
  } catch {
    return res.status(401).json({ ok: false, error: 'unauthorized' });
  }
}
