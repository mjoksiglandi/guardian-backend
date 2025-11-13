import { v5 as uuidv5 } from 'uuid';
import { pool } from '../db/pool.js';
import { CONFIG } from '../config.js';

export function uuidFromKey(deviceKey: string): string {
  return uuidv5(`guardian:${deviceKey}`, CONFIG.DEVICE_NS_UUID as any);
}

export async function ensureDevice(deviceKey: string): Promise<string> {
  const deviceId = uuidFromKey(deviceKey);
  await pool.query(
    `INSERT INTO device_key_map (device_key, device_id)
     VALUES ($1, $2)
     ON CONFLICT (device_key) DO NOTHING`, [deviceKey, deviceId]
  );
  await pool.query(
    `INSERT INTO device (id) VALUES ($1)
     ON CONFLICT (id) DO NOTHING`, [deviceId]
  );
  return deviceId;
}
