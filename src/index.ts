// src/index.ts
import express from 'express'
import helmet from 'helmet'
import cors from 'cors'
import morgan from 'morgan'
import cookieParser from 'cookie-parser'   // 👈 necesario para leer la cookie
import { CONFIG } from './config.js'

import  auth  from './routes/auth.js'
import { devices } from './routes/devices.js'
import { ingest } from './routes/ingest.js'
import { callsigns } from './routes/callsigns.js'
import { records } from './routes/records.js'
import { selftest } from './routes/selftest.js'

const app = express()

// Detrás de Nginx (requisito para que req.secure / X-Forwarded-Proto funcionen)
app.set('trust proxy', 1)

// Seguridad básica + logs
app.disable('x-powered-by')
app.use(helmet({
  // Si usas SharedArrayBuffer / mapas webgl muy estrictos, puedes ajustar políticas aquí.
  // crossOriginEmbedderPolicy: false,
  // contentSecurityPolicy: false,
}))
app.use(morgan('dev'))

// Body parsers
app.use(express.json({ limit: '2mb' }))
app.use(express.urlencoded({ extended: true }))

// Cookies
app.use(cookieParser())

// CORS (si front y API van por el mismo origen vía Nginx, podrías omitirlo)
app.use(cors({ origin: true, credentials: true }))

// Rutas
app.use('/api/auth', auth)
app.use('/api/devices', devices)
app.use('/api/ingest', ingest)
app.use('/api/callsigns', callsigns)
app.use('/api/records', records)
app.use('/api/selftest', selftest)

// 404
app.use((_req, res) => res.status(404).json({ ok: false, error: 'not_found' })) // 👈 corregido

// 500 (opcional pero útil)
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[ERROR]', err)
  res.status(500).json({ ok: false, error: 'server_error' })
})

app.listen(CONFIG.PORT, () => {
  console.log(`[API] listening on :${CONFIG.PORT}`)
})
