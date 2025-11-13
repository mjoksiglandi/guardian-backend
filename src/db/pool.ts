// src/db/pool.ts
import { Pool } from 'pg';

function usingSSL() {
  const m = (process.env.PGSSLMODE || '').toLowerCase();
  return m && m !== 'disable' ? { rejectUnauthorized: false } : false;
}

function maskConn(s: string) {
  return s.replace(/:\/\/([^:]+):[^@]+@/, '://$1:****@');
}

function buildConfig() {
  const url = process.env.DATABASE_URL || process.env.DB_URL;
  if (url) {
    console.log('[DB] Using connectionString', maskConn(url));
    return { connectionString: url, ssl: usingSSL() as any };
  }
  const cfg = {
    host: process.env.PGHOST || '127.0.0.1',
    port: Number(process.env.PGPORT || 5432),
    user: process.env.PGUSER || 'guardian',
    password: process.env.PGPASSWORD || '',
    database: process.env.PGDATABASE || 'guardian',
    ssl: usingSSL() as any,
  };
  console.log('[DB] Using discrete PG* env', { ...cfg, password: '****' });
  return cfg;
}

export const pool = new Pool(buildConfig());

// Ping de arranque para fallar rápido si hay problema de auth
export async function dbPing() {
  try {
    const r = await pool.query('select now() as now');
    return { ok: true, now: r.rows[0].now };
  } catch (e: any) {
    console.error('[DB] ping error', e.code, e.message);
    return { ok: false, error: e.code || e.message };
  }
}
