// THE DEV APP: the page (Vite) and the REAL @xeplr/payments/options routes, on
// a local Postgres, in one process. Not published.
//
//   npm run dev                  → http://localhost:19111, database xeplr_ui_payments_dev
//
// `npm run dev` offers PayU, and its Test keys asks PayU's test mode. The tests
// pass `before` to register a stand-in gateway beside it instead of asking PayU.
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import express from 'express'
import { createServer as createVite } from 'vite'

const require = createRequire(import.meta.url)
const root = fileURLToPath(new URL('..', import.meta.url))

/**
 * @param {{ port?: number, database?: string, key?: string, before?: (payments) => void }} opts
 * @returns {Promise<{ url, close, knex }>}
 */
export async function startDev({ port = 19111, database = 'xeplr_ui_payments_dev', key, before } = {}) {
  const knexLib = require('knex')
  // PG_HOST/PG_PORT/PG_USER/PG_PASSWORD when set (CI); else this machine's own Postgres as its user.
  const PG = process.env.PG_HOST
    ? { host: process.env.PG_HOST, port: Number(process.env.PG_PORT || 5432), user: process.env.PG_USER, password: process.env.PG_PASSWORD || '' }
    : { user: os.userInfo().username }
  const admin = knexLib({ client: 'pg', connection: { ...PG, database: 'postgres' } })
  const exists = await admin('pg_database').where({ datname: database }).first()
  if (!exists) await admin.raw('CREATE DATABASE ??', [database])
  await admin.destroy()
  const knex = knexLib({ client: 'pg', connection: { ...PG, database } })

  const options = require('@xeplr/payments/options')
  const ran = await knex.raw("SELECT to_regclass('payment_options') AS t")
  if (!ran.rows[0].t) for (const f of fs.readdirSync(options.migrationsDir).sort()) await knex.raw(fs.readFileSync(path.join(options.migrationsDir, f), 'utf8'))
  // A key that lasts between runs of `npm run dev`, kept out of git.
  const keyFile = path.join(root, 'dev', '.dev-key')
  process.env.ENCRYPTION_KEY = key || (fs.existsSync(keyFile) ? fs.readFileSync(keyFile, 'utf8').trim() : (() => { const k = crypto.randomBytes(32).toString('hex'); fs.writeFileSync(keyFile, k); return k })())
  require('@xeplr/db').bindModels(knex)
  if (before) await before(require('@xeplr/payments'))

  const app = express()
  app.use('/api/payments', express.json({ limit: '100kb' }), options.router({ requireApi: () => (req, res, next) => next() }))
  app.use('/api', (err, req, res, next) => res.status(err.status || 500).json({ message: err.message, code: err.code }))
  const vite = await createVite({ root, configFile: false, plugins: [(await import('@vitejs/plugin-react')).default()], server: { middlewareMode: true }, appType: 'spa', logLevel: 'error' })
  app.use(vite.middlewares)
  const server = await new Promise((resolve) => { const s = app.listen(port, '127.0.0.1', () => resolve(s)) })
  const url = 'http://127.0.0.1:' + server.address().port
  return { url, knex, pg: PG, close: async () => { server.close(); await vite.close(); await knex.destroy() } }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dev = await startDev()
  console.log('Payment options page: ' + dev.url)
}
