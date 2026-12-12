// The model, no React: the keys form and the API client — against the REAL
// @xeplr/payments/options routes on a real Postgres, through dev/server.js.
// A stand-in gateway ("Trial Pay") answers Test keys, so PayU is never asked.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { createRequire } from 'node:module'
import { registerTrial } from './trial.js'
import { createPaymentsApi, formOf, groupsOf, keptText, formProblems, isChanged, keysOf, bodyOf, statusOf, liveGaps, checkedText } from '../src/model.js'

const require = createRequire(import.meta.url)
const DB = 'xeplr_ui_payments_test_' + process.pid
let dev, api

async function devFetch(path, opts = {}) {
  const res = await fetch(dev.url + path, { ...opts, headers: { 'content-type': 'application/json' } })
  const body = await res.json().catch(() => null)
  if (!res.ok) { const err = new Error((body && body.message) || res.statusText); err.status = res.status; throw err }
  return body
}

before(async () => {
  const { startDev } = await import('../dev/server.js')
  dev = await startDev({ port: 0, database: DB, key: crypto.randomBytes(32).toString('hex'), before: registerTrial })
  api = createPaymentsApi({ fetch: devFetch })
})

after(async () => {
  if (dev) await dev.close()
  const admin = require('knex')({ client: 'pg', connection: { ...dev.pg, database: 'postgres' } })
  await admin.raw('DROP DATABASE IF EXISTS ??', [DB])
  await admin.destroy()
})

const trialOf = (list) => list.find((o) => o.gateway === 'trial')

test('createPaymentsApi needs the app\'s fetch', () => {
  assert.throws(() => createPaymentsApi({}), /pass \{ fetch: authFetch \}/)
})

test('every gateway is listed, off, in test mode; its form is grouped and asks for every required key at once', async () => {
  const list = await api.list()
  assert.deepEqual(list.map((o) => o.gateway), ['payu', 'trial'])
  const trial = trialOf(list)
  assert.equal(trial.enabled, false)
  assert.deepEqual(statusOf(trial), { text: 'Off', tone: 'quiet' })
  assert.deepEqual(groupsOf(trial.fields).map((g) => [g.group, g.fields.map((f) => f.name)]), [['Payments', ['apiKey', 'apiSecret']], ['Webhooks (optional)', ['hookSecret']]])
  const form = formOf(trial, 'test')
  assert.deepEqual(form, { apiKey: '', apiSecret: '', hookSecret: '' })
  assert.deepEqual(formProblems(trial, 'test', form), { apiKey: 'API key is needed.', apiSecret: 'API secret is needed.' })
  assert.equal(keptText(trial, 'test', trial.fields[1]), 'Not saved yet')
  assert.deepEqual(liveGaps(trial), ['API key', 'API secret'])
  assert.equal(groupsOf(undefined).length, 0)
})

test('save test keys: the secret never comes back, an empty box keeps it, a plain value can be cleared', async () => {
  let trial = trialOf(await api.list())
  const typed = { ...formOf(trial, 'test'), apiKey: 'good', apiSecret: 'sec-1' }
  assert.equal(isChanged(trial, 'test', typed), true)
  assert.deepEqual(bodyOf(trial, 'test', typed), { keys: { test: { apiKey: 'good', apiSecret: 'sec-1' } } }, 'an empty secret is not sent')
  trial = await api.save('trial', bodyOf(trial, 'test', typed))
  assert.deepEqual(trial.keys.test.values, { apiKey: 'good' })
  assert.deepEqual(trial.keys.test.secretsSet, ['apiSecret'])
  assert.equal(JSON.stringify(trial).includes('sec-1'), false, 'the secret is not in the answer')

  const again = formOf(trial, 'test')
  assert.deepEqual(again, { apiKey: 'good', apiSecret: '', hookSecret: '' })
  assert.equal(isChanged(trial, 'test', again), false)
  assert.deepEqual(formProblems(trial, 'test', again), {}, 'a saved secret may stay empty')
  assert.equal(keptText(trial, 'test', trial.fields[1]), 'Saved: type to replace')
  assert.equal(keptText(trial, 'test', trial.fields[0]), '')

  trial = await api.save('trial', bodyOf(trial, 'test', { ...again, apiKey: 'other' }))
  assert.deepEqual(trial.keys.test.secretsSet, ['apiSecret'], 'kept')
  assert.equal(trial.keys.test.values.apiKey, 'other')
  trial = await api.save('trial', bodyOf(trial, 'test', { ...again, apiKey: 'good' }))
  assert.deepEqual(keysOf(trial, { apiKey: '' }), { apiKey: '' }, 'an empty plain value is sent: it clears')
})

test('Test keys asks the gateway: typed keys before saving, saved keys kept as the last check', async () => {
  let trial = trialOf(await api.list())
  const bad = await api.test('trial', { mode: 'test', keys: keysOf(trial, { ...formOf(trial, 'test'), apiKey: 'nope' }) })
  assert.deepEqual(bad, { ok: false, message: 'Trial refused the API key.' })
  trial = trialOf(await api.list())
  assert.equal(trial.keys.test.checked, null, 'a test of typed keys is not kept')

  const ok = await api.test('trial', { mode: 'test', keys: keysOf(trial, formOf(trial, 'test')) })
  assert.deepEqual(ok, { ok: true, message: 'Trial took the keys (test).' })
  trial = trialOf(await api.list())
  assert.equal(trial.keys.test.checked.ok, true)
  assert.match(checkedText(trial, 'test', 'en-IN'), /^Worked on .+: Trial took the keys \(test\)\.$/)
  assert.equal(checkedText(trial, 'live'), null)

  const missing = await api.test('trial', { mode: 'live' })
  assert.deepEqual(missing, { ok: false, message: 'Enter API key, API secret first.' })
})

test('on, default, Test / Live per gateway: live only with live keys, and the card says which', async () => {
  let trial = await api.save('trial', { enabled: true })
  assert.equal(trial.isDefault, true, 'the first one on becomes the default')
  assert.deepEqual(statusOf(trial), { text: 'On · test: no money moves', tone: 'warn' })

  await assert.rejects(api.save('trial', { mode: 'live' }), (e) => e.status === 400 && /Enter Trial Pay's live API key, API secret before switching it to live/.test(e.message))
  trial = await api.save('trial', bodyOf(trial, 'live', { apiKey: 'good', apiSecret: 'live-1' }))
  assert.deepEqual(liveGaps(trial), [])
  trial = await api.save('trial', { mode: 'live' })
  assert.equal(trial.mode, 'live')
  assert.deepEqual(statusOf(trial), { text: 'On · live: real money', tone: 'good' })
  assert.equal(trial.keys.test.values.apiKey, 'good', 'the test keys are kept beside the live ones')

  const failed = { ...trial, keys: { ...trial.keys, live: { ...trial.keys.live, checked: { ok: false, message: 'no' } } } }
  assert.deepEqual(statusOf(failed), { text: 'On · live keys failed their last test', tone: 'bad' })
  const gaps = { ...trial, keys: { ...trial.keys, live: { ...trial.keys.live, missing: ['apiKey'] } } }
  assert.deepEqual(statusOf(gaps), { text: 'On, but its live keys are not all entered', tone: 'bad' })

  await assert.rejects(api.save('payu', { isDefault: true }), /Turn PayU on before making it the default/)
})
