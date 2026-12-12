// The page on its own, over the REAL @xeplr/payments/options routes
// (dev/server.js serves them from a local Postgres). Not published.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { PaymentOptionsPage, createPaymentsApi } from '../src/index.js'

// What @xeplr/ui-account's authFetch does, minus the sign-in: JSON in and out,
// a refusal thrown with its status.
async function devFetch(path, opts = {}) {
  const res = await fetch(path, { ...opts, headers: { 'content-type': 'application/json' } })
  const body = await res.json().catch(() => null)
  if (!res.ok) { const err = new Error((body && body.message) || res.statusText); err.status = res.status; throw err }
  return body
}

const api = createPaymentsApi({ fetch: devFetch, base: '/api/payments' })

// /broken: a design with no Test / Live switch, which the page refuses to draw.
function NoModes({ p }) {
  return <ul id="xeplr-payments-list">{(p.list || []).map((o) => <li key={o.gateway} data-xeplr-gateway={o.gateway}><button role="switch">{o.label}</button></li>)}</ul>
}

const page = window.location.pathname === '/broken'
  ? <PaymentOptionsPage api={api} design={NoModes} />
  : <PaymentOptionsPage api={api} webhookUrl={(g) => window.location.origin + '/api/payments/' + g + '/webhook'} />

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      {page}
    </BrowserRouter>
  </StrictMode>
)
