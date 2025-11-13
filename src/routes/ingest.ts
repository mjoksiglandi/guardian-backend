import { Router } from 'express';
import type { Request } from 'express';
import { pool } from '../db/pool.js';
import { ensureDevice } from '../utils/device-id.js';

export const ingest = Router();

type Tr = 'g'|'i';
type Item = {
  meta: { tr?: Tr; id: string };
  payload: {
    t: 1|2|3; la: number; lo: number;
    h?: number; r?: number; v?: number;
    dt?: string; ts?: number;
  };
};

function clientIp(req: Request) {
  return (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim()
      || (req.socket?.remoteAddress ?? null);
}

async function ensureMonthPartition(tsISO: string) {
  const month = tsISO.slice(0,7) + '-01';
  await pool.query(`SELECT create_report_partition($1::date)`, [month]);
}

/** POST /api/ingest
 * Acepta:
 *  - { meta, payload }
 *  - { items: [ { meta, payload }, ... ] }
 */
ingest.post('/', async (req, res) => {
  const raw = req.body;
  const srcIp = clientIp(req);
  const ua = req.headers['user-agent'] || '';

  let items: Item[] = [];
  if (raw?.meta && raw?.payload) items = [raw as Item];
  else if (Array.isArray(raw?.items)) items = raw.items as Item[];

  // log crudo
  const rawIns = await pool.query(
    `INSERT INTO ingest_raw (source_ip, user_agent, payload, items_count, status)
     VALUES ($1::inet, $2, $3::jsonb, $4, 'accepted') RETURNING id`,
    [srcIp, ua, JSON.stringify(raw), items.length || null]
  );
  const rawId: number = rawIns.rows[0].id;

  if (!items.length) {
    await pool.query(`UPDATE ingest_raw SET status='rejected', error_msg=$1 WHERE id=$2`,
      ['invalid_shape', rawId]);
    return res.status(400).json({ ok:false, error:'invalid_shape' });
  }

  const client = await pool.connect();
  let inserted = 0;

  try {
    await client.query('BEGIN');

    for (const it of items) {
      const key = it.meta.id;
      const deviceId = await ensureDevice(key);

      const tr: Tr = (it.meta.tr ?? 'g');
      const t = it.payload.t;
      const la = it.payload.la;
      const lo = it.payload.lo;
      const h  = it.payload.h ?? null;
      const r  = it.payload.r ?? null;
      const v  = it.payload.v ?? null;

      const tsIso = it.payload.dt
        ? new Date(it.payload.dt).toISOString()
        : (it.payload.ts ? new Date(it.payload.ts).toISOString() : new Date().toISOString());

      await ensureMonthPartition(tsIso);

      try {
        await client.query(
          `INSERT INTO report (device_id, type, transport, ts, lat, lon, altitude, heading, speed, meta, rx)
           VALUES ($1,$2,$3,$4::timestamptz,$5,$6,$7,$8,$9,$10,$11)
           ON CONFLICT (device_id, ts, type) DO NOTHING`,
          [deviceId, t, tr, tsIso, la, lo, h, r, v, null, 'ingest']
        );
        inserted++;
      } catch (e: any) {
        if (e?.code === '23505') { /* duplicado */ }
        else throw e;
      }
    }

    await client.query('COMMIT');
    return res.json({ ok:true, count: inserted, raw_id: rawId });
  } catch (e: any) {
    await client.query('ROLLBACK');
    console.error('[INGEST]', e?.code, e?.message);
    await pool.query(`UPDATE ingest_raw SET status='error', error_msg=$1 WHERE id=$2`,
      [String(e?.message || e), rawId]);
    return res.status(500).json({ ok:false, error:'db_error', raw_id: rawId });
  } finally {
    client.release();
  }
});
