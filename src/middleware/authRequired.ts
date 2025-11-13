import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export function authRequired(req: Request, res: Response, next: NextFunction) {
  const raw = (req as any).cookies?.auth
          || req.header('Authorization')?.replace(/^Bearer\s+/,'');
  if (!raw) return res.status(401).json({ ok:false, error:'unauthorized' });

  try {
    const payload = jwt.verify(raw, process.env.JWT_SECRET!);
    (req as any).user = payload;
    return next();
  } catch {
    return res.status(401).json({ ok:false, error:'invalid_token' });
  }
}
