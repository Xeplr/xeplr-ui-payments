// THE PAYMENTS API — every call the Payment options page makes to
// @xeplr/payments/options' router. No React.
//
//   const api = createPaymentsApi({ fetch: authFetch, base: '/api/payments' })
//
// `fetch(path, options)` resolves to the parsed JSON and throws an Error
// (with .status) for a refusal: @xeplr/ui-account's authFetch. Every call
// takes { signal } so a screen that closes stops what it asked for.

export function createPaymentsApi({ fetch: call, base = '/api/payments' } = {}) {
  if (typeof call !== 'function') throw new Error('createPaymentsApi: pass { fetch: authFetch } from @xeplr/ui-account')
  const root = String(base).replace(/\/+$/, '')
  const json = (method, path, body, signal) => call(root + path, { method, body: body === undefined ? undefined : JSON.stringify(body), signal })
  const at = (gateway) => '/options/' + encodeURIComponent(gateway)
  return {
    /** Every gateway: { gateway, label, enabled, isDefault, mode, fields, keys: { test, live } }. Never a secret. */
    list: ({ signal } = {}) => json('GET', '/options', undefined, signal).then((r) => r.dataArray),
    /** { enabled?, mode?, isDefault?, keys?: { test?, live? } } → the gateway as saved. An empty secret keeps the saved one. */
    save: (gateway, body, { signal } = {}) => json('PATCH', at(gateway), body, signal),
    /** { mode, keys? } → { ok, message }: asks the gateway, moves no money. Typed keys are tried before saving. */
    test: (gateway, body, { signal } = {}) => json('POST', at(gateway) + '/test', body, signal)
  }
}
