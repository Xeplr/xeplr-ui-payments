// A stand-in gateway for the tests, beside PayU: its Test keys says yes to the
// API key "good", so PayU is never asked.
export function registerTrial(payments) {
  if (payments.gatewayOf('trial')) return
  payments.registerGateway({
    name: 'trial', label: 'Trial Pay',
    settings: [
      { name: 'apiKey', label: 'API key', required: true, group: 'Payments', help: 'Trial dashboard › Keys' },
      { name: 'apiSecret', label: 'API secret', secret: true, required: true, group: 'Payments' },
      { name: 'hookSecret', label: 'Webhook secret', secret: true, group: 'Webhooks (optional)' },
      { name: 'test', kind: 'mode' }
    ],
    supports: ['status', 'parseWebhook', 'checkKeys'],
    open: (s) => ({
      status: async (id) => ({ orderId: id, status: 'pending', currency: 'INR' }),
      parseWebhook: async () => ({ type: 'payment.pending', verified: true, payment: { orderId: 'x', status: 'pending', currency: 'INR' } }),
      checkKeys: async () => (s.apiKey === 'good' ? { ok: true, message: 'Trial took the keys (' + (s.test ? 'test' : 'live') + ').' } : { ok: false, message: 'Trial refused the API key.' })
    })
  })
}
