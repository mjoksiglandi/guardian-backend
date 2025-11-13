import { Router } from 'express';
import { dbPing } from '../db/pool.js';

export const selftest = Router();

selftest.get('/', async (_req, res) => {
  const ping = await dbPing();
  if (!ping.ok) return res.status(500).json({ ok:false, error:'db_down' });
  return res.json({ ok:true, db_time: ping.now });
});
