# @xeplr/ui-payments — map

The Payment options page over `@xeplr/payments/options`' routes (GET /options, PATCH /options/:gateway,
POST /options/:gateway/test). Strict MVC. One set of options per app; Super Admin only (server side).
The form is drawn from each gateway's `fields` (its settings list on the server).

## Where things are
Model (no React; also `@xeplr/ui-payments/model` via `src/model.js`):
- `src/paymentsApi.js` — `createPaymentsApi({ fetch, base })` → `list`, `save(gateway, body)`, `test(gateway, { mode, keys })`; each takes `{ signal }`
- `src/paymentForm.js` — `formOf` (saved plain values, secrets empty), `groupsOf`, `keptText`, `formProblems` (a saved secret may stay empty), `isChanged`, `keysOf`/`bodyOf` (empty secret not sent = kept; empty plain value sent = cleared), `statusOf` (card line), `liveGaps`, `checkedText`
Controller: `src/usePaymentOptions.js` — URL `?gateway=` and `?keys=test|live` decide what is open; form values reset per gateway+tab; `save`, `testKeys` (aborts on change/unmount), `toggle` (asks when turning the default off), `setMode` (live: opens the live tab when keys are missing, else asks), `makeDefault`
Design: `src/designs/PaymentOptionsScreen.jsx` (`{ p, title, webhookUrl }`: cards left, keys panel right) + `payments.css` (`xeplr-payments-*`, `--xp-*` read the `--xeplr-*` theme, dark without one)
Rules: `src/validateDesign.js` — `PAYMENT_OPTIONS_RULES`. Page: `src/pages.jsx` — `PaymentOptionsPage` (controller + `useDesignCheck` + design, `Broken` when something is missing)
Dev: `dev/server.js` — `startDev({ port, database, key, before })`: Vite + the REAL routes on local Postgres; `dev/main.jsx` mounts the page (`/broken`: a design the page refuses)

## To change X, edit Y
- A gateway's fields, groups or help → its `settings` in `@xeplr/payments` `lib/gateways/<name>` (not here)
- What is sent → `paymentForm.js` → `keysOf` / `bodyOf`
- A card's status line → `paymentForm.js` → `statusOf`
- What a design must have → `validateDesign.js` (+ the id in the default design)

## Rules and traps
- `useUrlState`'s setter changes with the query: handlers read it through `setters` (a ref), or effects loop.
- Secrets live only in the open form; a saved one is never sent back (`keys[mode].secretsSet` names it).
- The server moves the default (and refuses live without live keys): after a change the list is read again; never compute the default here.
- `fetch` is the app's `authFetch` (parsed JSON; throws with `.status`).

## Test
`npm test` — `test/model.test.js` (real routes through `startDev`, a throwaway Postgres DB, stand-in gateway `test/trial.js`). `npm run test:browser` — `test/page.check.js`, Playwright, 31 checks (`SHOTS=dir` for screenshots).
