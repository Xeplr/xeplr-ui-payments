// The Payment options page in a real browser, over the REAL routes and a real
// Postgres (dev/server.js). A stand-in gateway ("Trial Pay") answers Test keys.
//
//   npm run test:browser          (screenshots: SHOTS=<folder> npm run test:browser)
//
// Not part of `npm test`: it needs a browser. Holds the page to what a person
// does: every gateway listed and off, keys saved per tab with secrets never
// shown again, Test keys saying what the gateway said, on/off and default,
// Test / Live on each card (live only with live keys, and asked first), what is
// open surviving a reload, a design without the switch refused, no errors.
import { chromium } from 'playwright'
import crypto from 'node:crypto'
import { createRequire } from 'node:module'
import { startDev } from '../dev/server.js'
import { registerTrial } from './trial.js'

const require = createRequire(import.meta.url)
const DB = 'xeplr_ui_payments_check_' + process.pid
const results = []
const check = (name, cond, detail) => { results.push([name, cond]); console.log((cond ? '  ok   ' : '  FAIL ') + name + (!cond && detail ? ' — ' + detail : '')) }
const shots = process.env.SHOTS

const dev = await startDev({ port: 0, database: DB, key: crypto.randomBytes(32).toString('hex'), before: registerTrial })
const browser = await chromium.launch()
const saved = () => fetch(dev.url + '/api/payments/options').then((r) => r.json()).then((r) => r.dataArray)
const trialSaved = async () => (await saved()).find((o) => o.gateway === 'trial')

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !/the server responded with a status of 4\d\d/.test(m.text())) errors.push(m.text()) })
  await page.goto(dev.url, { waitUntil: 'networkidle' })
  const card = (g) => page.locator('[data-xeplr-gateway="' + g + '"]')
  const form = page.locator('#xeplr-payments-form')

  console.log('\nthe page as it opens')
  check('every gateway has a card', (await page.locator('[data-xeplr-gateway]').count()) === 2)
  check('each is off', (await card('payu').getByText('Off').isVisible()) && (await card('trial').getByText('Off').isVisible()))
  check('each card has Test / Live, Test picked', (await card('trial').locator('[data-xeplr-mode="test"]').getAttribute('aria-checked')) === 'true')
  check('the first gateway is open, its test keys shown', (await page.getByRole('heading', { name: 'PayU' }).isVisible()) && (await page.locator('[data-xeplr-tab="test"]').getAttribute('aria-selected')) === 'true')
  check('PayU\'s fields come grouped from its settings', (await form.getByText('Payments, UPI and refunds').isVisible()) && (await form.getByText('Payment links (optional)').isVisible()))
  check('the salt is a password box', (await page.locator('#xeplr-payments-field-salt').getAttribute('type')) === 'password')
  check('the webhook address is shown', (await page.locator('#xeplr-payments-webhook').textContent()).endsWith('/api/payments/payu/webhook'))
  if (shots) await page.screenshot({ path: shots + '/1-open.png' })

  console.log('\nkeys for Trial Pay')
  await card('trial').click()
  check('choosing a card opens it, and the URL says so', (await page.getByRole('heading', { name: 'Trial Pay' }).isVisible()) && new URL(page.url()).searchParams.get('gateway') === 'trial')
  check('Save waits for a change', await page.locator('#xeplr-payments-save').isDisabled())
  await page.locator('#xeplr-payments-field-apiKey').fill('nope')
  await page.locator('#xeplr-payments-save').click()
  check('every problem shows at once', await form.getByText('API secret is needed.').isVisible())
  await page.locator('#xeplr-payments-field-apiSecret').fill('sec-typed-1')
  await page.locator('#xeplr-payments-test').click()
  await form.getByText('Trial refused the API key.').waitFor({ timeout: 5000 }).catch(() => {})
  check('Test keys tries what is typed, and says what the gateway said', await form.getByText('Trial refused the API key.').isVisible())
  await page.locator('#xeplr-payments-field-apiKey').fill('good')
  await page.locator('#xeplr-payments-save').click()
  await page.getByText("Trial Pay's test keys are saved.").waitFor({ timeout: 5000 }).catch(() => {})
  check('Save saves them', (await trialSaved()).keys.test.values.apiKey === 'good')
  check('the secret box is empty again and says it is saved', (await page.locator('#xeplr-payments-field-apiSecret').inputValue()) === '' && (await page.locator('#xeplr-payments-field-apiSecret').getAttribute('placeholder')) === 'Saved: type to replace')
  check('the secret never reached the page', !(await page.content()).includes('sec-typed-1'))
  await page.locator('#xeplr-payments-test').click()
  await form.getByText('Trial took the keys (test).').waitFor({ timeout: 5000 }).catch(() => {})
  check('Test keys with the saved secret works', await form.getByText('Trial took the keys (test).').isVisible())

  console.log('\non, default, Test / Live')
  await card('trial').getByRole('switch').click()
  await card('trial').getByText('Default').waitFor({ timeout: 5000 }).catch(() => {})
  check('turning it on makes it the default', await card('trial').getByText('Default').isVisible())
  check('its card says test: no money moves', await card('trial').getByText('On · test: no money moves').isVisible())
  await card('trial').locator('[data-xeplr-mode="live"]').click()
  await page.waitForTimeout(300)
  check('Live without live keys opens the live keys instead', new URL(page.url()).searchParams.get('keys') === 'live' && (await page.locator('[data-xeplr-tab="live"]').getAttribute('aria-selected')) === 'true')
  check('...and stays in test', (await trialSaved()).mode === 'test')
  check('the live tab says live keys take real money', await form.locator('xpath=preceding-sibling::p[1]').getByText('Live keys take real money.').isVisible())
  check('test keys are not shown on the live tab', (await page.locator('#xeplr-payments-field-apiKey').inputValue()) === '')
  await page.locator('#xeplr-payments-field-apiKey').fill('good')
  await page.locator('#xeplr-payments-field-apiSecret').fill('live-secret-1')
  await page.locator('#xeplr-payments-save').click()
  await page.getByText("Trial Pay's live keys are saved.").waitFor({ timeout: 5000 }).catch(() => {})
  check('the live keys are saved beside the test ones', (await trialSaved()).keys.live.secretsSet.includes('apiSecret') && (await trialSaved()).keys.test.values.apiKey === 'good')
  await card('trial').locator('[data-xeplr-mode="live"]').click()
  check('going live asks first', await page.getByText('Customers will pay real money through Trial Pay, with its live keys.').isVisible())
  await page.getByRole('button', { name: 'Cancel' }).click()
  check('Cancel keeps it in test', (await trialSaved()).mode === 'test')
  await card('trial').locator('[data-xeplr-mode="live"]').click()
  await page.getByRole('button', { name: 'Go live' }).click()
  await card('trial').getByText('On · live: real money').waitFor({ timeout: 5000 }).catch(() => {})
  check('Go live switches it', (await trialSaved()).mode === 'live' && await card('trial').getByText('On · live: real money').isVisible())
  if (shots) await page.screenshot({ path: shots + '/2-live.png' })

  console.log('\nreload, default, off')
  await page.reload({ waitUntil: 'networkidle' })
  check('a reload lands on the same gateway and tab', (await page.getByRole('heading', { name: 'Trial Pay' }).isVisible()) && (await page.locator('[data-xeplr-tab="live"]').getAttribute('aria-selected')) === 'true')
  await card('payu').click()
  check('Make default waits for the gateway to be on', await page.locator('#xeplr-payments-default').isDisabled())
  await card('trial').getByRole('switch').click()
  check('turning the default off asks first', await page.getByText('Trial Pay is the default.', { exact: false }).isVisible())
  await page.getByRole('button', { name: 'Turn off' }).click()
  await card('trial').getByText('Off').waitFor({ timeout: 5000 }).catch(() => {})
  const after = await trialSaved()
  check('Turn off turns it off; nothing is the default', !after.enabled && !after.isDefault && (await page.getByText('Default', { exact: true }).count()) === 0)

  console.log('\na design without what the page needs')
  await page.goto(dev.url + '/broken', { waitUntil: 'networkidle' })
  check('is refused, naming what is missing', (await page.getByRole('alert').getByText('this design cannot be used').isVisible()) && (await page.getByText('A Test choice (data-xeplr-mode="test")', { exact: false }).isVisible()))
  const designErrors = errors.filter((e) => /design is missing required elements/.test(e))
  check('nothing else logged an error', errors.length === designErrors.length, errors.join(' | '))
} finally {
  await browser.close()
  await dev.close()
  const admin = require('knex')({ client: 'pg', connection: { ...dev.pg, database: 'postgres' } })
  await admin.raw('DROP DATABASE IF EXISTS ??', [DB])
  await admin.destroy()
}

const failed = results.filter(([, ok]) => !ok)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
if (failed.length) process.exit(1)
