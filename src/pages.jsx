// THE READY-MADE PAGE: controller + design, checked. A design missing what
// the page needs is not drawn half-working; the page says what is missing.
import { useDesignCheck } from '@xeplr/ui-utils'
import { usePaymentOptions } from './usePaymentOptions.js'
import { PAYMENT_OPTIONS_RULES } from './validateDesign.js'
import { PaymentOptionsScreen } from './designs/PaymentOptionsScreen.jsx'

function Broken({ missing }) {
  return (
    <div className="xeplr-payments xeplr-payments-broken" role="alert">
      <h1>PaymentOptionsPage: this design cannot be used</h1>
      <p>It is missing what the page needs:</p>
      <ul>{missing.map((m) => <li key={m}>{m}</li>)}</ul>
    </div>
  )
}

/**
 * The Payment options page. Props:
 *   api         createPaymentsApi({ fetch: authFetch, base: '/api/payments' })
 *   design      optional: your own design, given { p, title, webhookUrl }
 *   title       optional heading (default 'Payment options')
 *   webhookUrl  optional (gateway) => the address the gateway's dashboard should call; shown under the keys
 *   urlKey      optional query key for the open gateway (default 'gateway')
 *   tabKey      optional query key for the keys shown, test or live (default 'keys')
 */
export function PaymentOptionsPage({ api, design, title, webhookUrl, urlKey, tabKey }) {
  const p = usePaymentOptions({ api, urlKey, tabKey })
  const check = useDesignCheck(PAYMENT_OPTIONS_RULES, p)
  const View = design || PaymentOptionsScreen
  if (check.missing.length) return <Broken missing={check.missing} />
  return <div ref={check.ref}><View p={p} title={title} webhookUrl={webhookUrl} /></div>
}
