import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';

export const callsigns = Router();

/** GET /api/callsigns -> lista alias vigentes */
callsigns.get('/', requireAuth, async (_req, res) => {
  const sql = `
    SELECT d.id, a.alias
    FROM device d
    LEFT JOIN LATERAL (
      SELECT alias FROM device_alias da
      WHERE da.device_id = d.id AND da.valid_to IS NULL
      ORDER BY da.valid_from DESC
      LIMIT 1
    ) a ON TRUE
  `;
  const q = await pool.query(sql);
  return res.json({ ok:true, data: q.rows });
});

/** PUT /api/callsigns/:id { callsign } */
callsigns.put('/:id', requireAuth, async (req, res) => {
  const id = req.params.id;
  const callsign = (req.body?.callsign ?? '').toString().trim();
  if (!callsign) return res.status(400).json({ ok:false, error:'bad_payload' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`INSERT INTO device (id) VALUES ($1) ON CONFLICT (id) DO NOTHING`, [id]);
    await client.query(`UPDATE device_alias SET valid_to = now() WHERE device_id=$1 AND valid_to IS NULL`, [id]);
    await client.query(`INSERT INTO device_alias (device_id, alias) VALUES ($1, $2)`, [id, callsign]);
    await client.query('COMMIT');
    return res.json({ ok:true });
  } catch (e) {
    await client.query('ROLLBACK');
    console.error('[CALLSIGNS]', e);
    return res.status(500).json({ ok:false, error:'db_error' });
  } finally {
    client.release();
  }
});

/** DELETE /api/callsigns/:id -> cierra alias vigente */
callsigns.delete('/:id', requireAuth, async (req, res) => {
  const id = req.params.id;
  await pool.query(`UPDATE device_alias SET valid_to=now() WHERE device_id=$1 AND valid_to IS NULL`, [id]);
  return res.json({ ok:true });
});
