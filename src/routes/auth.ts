// src/routes/auth.ts
import { Router, Request, Response } from 'express';
import type { CookieOptions } from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { Pool } from 'pg';

/**
 * Requisitos en index.ts:
 *   app.set('trust proxy', 1)
 *   app.use(express.json())
 *   app.use(cors({ origin: true, credentials: true }))
 */

export const auth = Router();

/* ========================
 * Configuración / helpers
 * ======================== */

const COOKIE_NAME = 'auth';
const JWT_SECRET = process.env.JWT_SECRET || '';
const JWT_EXPIRES_SECONDS = 24 * 60 * 60; // 1 día
const DB_URL = process.env.DB_URL || process.env.DATABASE_URL || '';

if (!JWT_SECRET) {
  throw new Error('Falta JWT_SECRET en variables de entorno');
}

const pool = DB_URL ? new Pool({ connectionString: DB_URL }) : null;

type UserRow = {
  id: string;
  username: string;
  password_hash: string; // bcrypt hash
  role: string;
};

type JwtClaims = {
  sub: string;
  username: string;
  role: string;
  exp?: number;
};

/** Detecta si la request vino por HTTPS (Nginx pone X-Forwarded-Proto) */
function isHttps(req: Request): boolean {
  const xfProto = (req.headers['x-forwarded-proto'] || '').toString().split(',')[0].trim();
  return req.secure || xfProto === 'https';
}

/** Opciones de cookie en función de HTTP/HTTPS */
function cookieOpts(req: Request): CookieOptions {
  return {
    httpOnly: true,
    secure: isHttps(req),   // ← clave para evitar el loop en 8080
    sameSite: 'lax',
    path: '/',
    maxAge: JWT_EXPIRES_SECONDS * 1000,
  };
}

/** Firma un JWT con los datos mínimos */
function signToken(u: Pick<UserRow, 'id' | 'username' | 'role'>): string {
  const claims: JwtClaims = { sub: u.id, username: u.username, role: u.role };
  return jwt.sign(claims, JWT_SECRET, { expiresIn: JWT_EXPIRES_SECONDS });
}

/** Verifica JWT, retorna claims o null */
function verifyToken(token?: string): JwtClaims | null {
  if (!token) return null;
  try {
    return jwt.verify(token, JWT_SECRET) as JwtClaims;
  } catch {
    return null;
  }
}

/** Saca cookie simple sin depender de cookie-parser */
function getCookie(req: Request, name: string): string | undefined {
  const raw = req.headers.cookie;
  if (!raw) return undefined;
  const parts = raw.split(';');
  for (const p of parts) {
    const [k, ...rest] = p.trim().split('=');
    if (k === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

/* ========================
 * Acceso a usuarios
 * ======================== */

/**
 * Intenta buscar usuario en DB.
 * Ajusta la tabla según tu esquema. Se proveen 2 consultas de ejemplo:
 *  - users(username, password_hash, role)
 *  - app_user(username, password_hash, role)
 */
async function findUserInDb(username: string): Promise<UserRow | null> {
  if (!pool) return null;

  const queries = [
    `SELECT id, username, password_hash, role FROM users WHERE username = $1 LIMIT 1`,
    `SELECT id, username, password_hash, role FROM app_user WHERE username = $1 LIMIT 1`,
  ];

  for (const q of queries) {
    try {
      const r = await pool.query(q, [username]);
      if (r.rows?.length) return r.rows[0] as UserRow;
    } catch {
      // Ignora y prueba la siguiente variante
    }
  }
  return null;
}

/**
 * Fallback admin por variables de entorno para bootstrap:
 *   ADMIN_USER, ADMIN_PASS        (texto plano — uso solo temporal)
 *   ADMIN_PASS_BCRYPT             (hash bcrypt recomendado)
 * Retorna un UserRow sintético si calza.
 */
async function findUserFallback(username: string, password: string): Promise<UserRow | null> {
  const ADMIN_USER = process.env.ADMIN_USER || 'admin';
  const ADMIN_PASS_BCRYPT = process.env.ADMIN_PASS_BCRYPT || '';
  const ADMIN_PASS = process.env.ADMIN_PASS || '';

  if (username !== ADMIN_USER) return null;

  if (ADMIN_PASS_BCRYPT) {
    const ok = await bcrypt.compare(password, ADMIN_PASS_BCRYPT);
    if (!ok) return null;
  } else if (ADMIN_PASS) {
    if (password !== ADMIN_PASS) return null;
  } else {
    // Último recurso: permite Admin#2025 solo si no hay nada seteado (para laboratorio)
    if (password !== 'Admin#2025') return null;
  }

  return {
    id: '00000000-0000-0000-0000-000000000001',
    username: ADMIN_USER,
    password_hash: ADMIN_PASS_BCRYPT || '',
    role: 'admin',
  };
}

/** Autentica contra DB y/o fallback, valida password con bcrypt si hay hash */
async function authenticate(username: string, password: string): Promise<UserRow | null> {
  const u = await findUserInDb(username);
  if (u) {
    // Con DB: requiere hash bcrypt
    const ok = await bcrypt.compare(password, u.password_hash);
    return ok ? u : null;
  }
  // Sin DB: usa fallback
  return findUserFallback(username, password);
}

/* ========================
 * Rutas
 * ======================== */

/** POST /api/auth/login  -> set-cookie + { ok:true } */
auth.post('/login', async (req: Request, res: Response) => {
  try {
    const { username, password } = (req.body || {}) as { username?: string; password?: string };
    if (!username || !password) {
      return res.status(400).json({ ok: false, error: 'missing_credentials' });
    }

    const user = await authenticate(username, password);
    if (!user) {
      return res.status(401).json({ ok: false, error: 'invalid_credentials' });
    }

    const token = signToken({ id: user.id, username: user.username, role: user.role });

    res.cookie(COOKIE_NAME, token, cookieOpts(req));
    return res.json({ ok: true });
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('LOGIN error:', err);
    return res.status(500).json({ ok: false, error: 'server_error' });
  }
});

/** POST /api/auth/logout -> borra cookie */
auth.post('/logout', (req: Request, res: Response) => {
  // Para borrar correctamente, las opciones deben coincidir con las usadas al setear
  res.clearCookie(COOKIE_NAME, {
    ...cookieOpts(req),
    // clearCookie ignora maxAge; mantener mismos flags (secure/samesite/path)
  });
  return res.json({ ok: true });
});

/** GET /api/auth/me -> { ok:true, authenticated, user? } */
auth.get('/me', (req: Request, res: Response) => {
  const bearer = (req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  const cookieToken = getCookie(req, COOKIE_NAME);
  const token = bearer || cookieToken;

  const claims = verifyToken(token);
  if (!claims) {
    return res.json({ ok: true, authenticated: false });
  }
  return res.json({
    ok: true,
    authenticated: true,
    user: {
      id: claims.sub,
      username: claims.username,
      role: claims.role,
    },
  });
});

export default auth;
