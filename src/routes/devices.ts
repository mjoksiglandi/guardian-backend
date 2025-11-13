import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';

export const devices = Router();

/** GET /api/devices?day=YYYY-MM-DD&types=1,2,3&bbox=minLon,minLat,maxLon,maxLat */
devices.get('/', requireAuth, async (req, res) => {
  const day = (req.query.day as string) || new Date().toISOString().slice(0,10);
  const types = (req.query.types as string) || '1,2,3';
  const typeList = types.split(',').map(t => Number(t)).filter(t => [1,2,3].includes(t));
  const bbox = (req.query.bbox as string) || '';
  const start = `${day}T00:00:00.000Z`;
  const end   = `${day}T23:59:59.999Z`;

  const params: any[] = [start, end, typeList];
  let where = `ts >= $1 AND ts <= $2 AND type = ANY($3)`;
  if (bbox) {
    const [minLon, minLat, maxLon, maxLat] = bbox.split(',').map(Number);
    if ([minLon,minLat,maxLon,maxLat].every(Number.isFinite)) {
      where += ` AND lon BETWEEN $4 AND $5 AND lat BETWEEN $6 AND $7`;
      params.push(minLon, maxLon, minLat, maxLat);
    }
  }

  const sql = `
    SELECT device_id AS id, type AS t, transport AS tr,
           lat AS la, lon AS lo, altitude AS h, heading AS r, speed AS v,
           EXTRACT(EPOCH FROM ts)*1000 AS ts,
           to_char(ts,'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS dt,
           rx
    FROM report
    WHERE ${where}
    ORDER BY device_id, ts
    LIMIT 50000
  `;

  const q = await pool.query(sql, params);
  return res.json({ ok:true, data: q.rows });
});
