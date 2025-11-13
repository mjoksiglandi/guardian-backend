import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';

export const records = Router();

/** DELETE /api/records/:rowId */
records.delete('/:rowId', requireAuth, async (req, res) => {
  const rowId = Number(req.params.rowId);
  if (!Number.isFinite(rowId)) return res.status(400).json({ ok:false, error:'rowId_invalid' });

  const r = await pool.query(`DELETE FROM report WHERE id=$1`, [rowId]);
  return res.json({ ok:true, deleted: r.rowCount || 0 });
});
