# @xeplr/ui-payments

The **Payment options** page of a xeplr app, over [`@xeplr/payments/options`](https://www.npmjs.com/package/@xeplr/payments). One set of options for the whole app:

- **Turn gateways on and off**, and pick the **default** one your server pays with.
- **Test and live keys side by side.** Each gateway has its own **Test / Live** switch; switching never loses the other set.
- **Live only with live keys,** and only after "Switch to live?" is answered. Turning the default off asks first too.
- **Test keys** asks the gateway whether it takes the keys (typed or saved) and **moves no money**. The last test of the saved keys is kept and shown.
- **Secrets are never shown again.** A saved salt or client secret shows as "Saved: type to replace"; an empty box keeps it.
- The form is drawn from each gateway's own settings list (fields, groups, help), so a new gateway needs nothing here.

```
npm install @xeplr/ui-payments
```

Peer dependencies: `react`, `react-router-dom`, `@xeplr/ui-utils`. MIT.

## Use the page

```jsx
import { PaymentOptionsPage, createPaymentsApi } from '@xeplr/ui-payments'
import { authFetch } from '@xeplr/ui-account'

const api = createPaymentsApi({ fetch: authFetch, base: '/api/payments' })

<PaymentOptionsPage api={api} webhookUrl={(gateway) => 'https://pay.example.com/payments/' + gateway + '/webhook'} />
```

| Prop | |
|---|---|
| `api` | **Required.** `createPaymentsApi({ fetch, base })`: `base` is where the server mounted `options.router()` |
| `webhookUrl` | `(gateway) => address`: the address to paste in the gateway's dashboard, shown under the keys. Point it where the server mounted `options.webhooks({ receive })` (e.g. `origin + '/api/payments/' + gateway + '/webhook'`): that route checks every call with the keys saved here, in the gateway's current mode. Left out, nothing is shown |
| `title` | Heading (default "Payment options") |
| `design` | Your own design, given `{ p, title, webhookUrl }` |
| `urlKey`, `tabKey` | The query keys for the open gateway and the keys tab (default `gateway`, `keys`). A refresh lands on the same gateway and tab |

**The server side** is `@xeplr/payments/options`: its migrations, `ENCRYPTION_KEY`, `options.router({ requireApi })` and `options.webhooks({ receive })`. Its APIs and the **Payment options** menu are for **Super Admin only**: the keys move money for the whole app. See its README.

## Use your own design

The controller gives everything; a design only draws:

```js
const p = usePaymentOptions({ api })
// p.list, p.open, p.tab, p.values, p.problems, p.busy, p.testing, p.tried, p.changed
// p.select(gateway), p.setTab('test' | 'live'), p.set(name, value), p.save(e), p.testKeys(),
// p.toggle(option), p.setMode(option, 'test' | 'live'), p.makeDefault(option)
```

A design given to `PaymentOptionsPage` is checked before it is drawn (`PAYMENT_OPTIONS_RULES`). One missing any of these is **not drawn**; the page names what is missing:

- the list `id="xeplr-payments-list"`, a card per gateway `data-xeplr-gateway="<name>"`, each with an on/off `role="switch"` and Test / Live choices `data-xeplr-mode="test"` / `"live"`;
- tabs `data-xeplr-tab="test"` / `"live"`;
- the form `id="xeplr-payments-form"` with `id="xeplr-payments-save"` and `id="xeplr-payments-test"`, and secrets in `type="password"` boxes.

## Use the model alone

No React: `@xeplr/ui-payments/model` gives `createPaymentsApi` and the form's pure functions (`formOf`, `groupsOf`, `formProblems`, `bodyOf`, `keysOf`, `statusOf`, `liveGaps`, `checkedText`, …).

## Look

Classes are `xeplr-payments-*`, scoped under `.xeplr-payments`. Colours follow the app's `--xeplr-*` theme and are dark without one; set `--xp-*` to change them here only.

## Develop and test

```
npm run dev             # the page over the real routes, on local Postgres: http://localhost:19111
npm test                # the model against the real routes (a throwaway database)
npm run test:browser    # Playwright: 31 checks of what a person does (SHOTS=<folder> for screenshots)
```

The tests use a stand-in gateway beside PayU, so PayU is never asked. `npm run dev`'s Test keys asks PayU's test mode.
