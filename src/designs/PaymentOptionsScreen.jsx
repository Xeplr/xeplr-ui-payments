// THE DEFAULT DESIGN — presentation only. Everything comes from the controller
// (`p`, usePaymentOptions); nothing here decides anything.
//
// Left: one card per gateway (on/off, Test / Live, default). Right: the open
// gateway's keys, test and live side by side as two tabs.
import { MODES, groupsOf, keptText, statusOf, checkedText } from '../paymentForm.js'
import './payments.css'

function Switch({ option, p }) {
  return (
    <button type="button" role="switch" aria-checked={option.enabled} aria-label={'Turn ' + option.label + (option.enabled ? ' off' : ' on')}
      id={'xeplr-payments-on-' + option.gateway} className={'xeplr-payments-switch' + (option.enabled ? ' is-on' : '')}
      disabled={p.busy === option.gateway} onClick={(e) => { e.stopPropagation(); p.toggle(option) }}>
      <span />
    </button>
  )
}

function ModeSwitch({ option, p }) {
  return (
    <div className="xeplr-payments-mode" role="radiogroup" aria-label={option.label + ' uses'} onClick={(e) => e.stopPropagation()}>
      {MODES.map((m) => (
        <button key={m} type="button" role="radio" aria-checked={option.mode === m} data-xeplr-mode={m}
          className={option.mode === m ? 'is-picked is-' + m : ''} disabled={p.busy === option.gateway}
          onClick={() => p.setMode(option, m)}>{m === 'test' ? 'Test' : 'Live'}</button>
      ))}
    </div>
  )
}

function Card({ option, p }) {
  const status = statusOf(option)
  const open = p.open && p.open.gateway === option.gateway
  return (
    <li data-xeplr-gateway={option.gateway} className={'xeplr-payments-card' + (open ? ' is-open' : '')}
      onClick={() => p.select(option.gateway)} aria-current={open ? 'true' : undefined}>
      <div className="xeplr-payments-card-head">
        <span className="xeplr-payments-name">{option.label}</span>
        {option.isDefault ? <span className="xeplr-payments-badge">Default</span> : null}
        <span className="xeplr-payments-grow" />
        <Switch option={option} p={p} />
      </div>
      <div className={'xeplr-payments-status is-' + status.tone}>{status.text}</div>
      <div className="xeplr-payments-card-foot">
        <ModeSwitch option={option} p={p} />
        <code className="xeplr-payments-id" title="The gateway id your app opens">{option.gateway}</code>
      </div>
    </li>
  )
}

function Field({ field, p }) {
  const id = 'xeplr-payments-field-' + field.name
  const problem = p.problems[field.name]
  return (
    <label className="xeplr-payments-field" htmlFor={id}>
      <span className="xeplr-payments-label">{field.label}{field.required ? <em> required</em> : null}</span>
      <input id={id} name={field.name} type={field.secret ? 'password' : 'text'} autoComplete={field.secret ? 'new-password' : 'off'} spellCheck={false}
        value={p.values[field.name] || ''} placeholder={keptText(p.open, p.tab, field)} aria-invalid={problem ? 'true' : undefined}
        onChange={(e) => p.set(field.name, e.target.value)} />
      {problem ? <span className="xeplr-payments-problem">{problem}</span> : field.help ? <span className="xeplr-payments-help">{field.help}</span> : null}
    </label>
  )
}

function Keys({ p, webhookUrl }) {
  const o = p.open
  const live = p.tab === 'live'
  const checked = checkedText(o, p.tab)
  const inUse = o.mode === p.tab
  return (
    <section className="xeplr-payments-panel" aria-label={o.label + ' keys'}>
      <div className="xeplr-payments-panel-head">
        <h2>{o.label}</h2>
        <span className="xeplr-payments-grow" />
        {o.isDefault ? <span className="xeplr-payments-muted">The default gateway</span>
          : <button type="button" id="xeplr-payments-default" disabled={!o.enabled || p.busy === o.gateway}
              title={o.enabled ? '' : 'Turn it on first'} onClick={() => p.makeDefault(o)}>Make default</button>}
      </div>
      <div className="xeplr-payments-tabs" role="tablist">
        {MODES.map((m) => (
          <button key={m} type="button" role="tab" aria-selected={p.tab === m} data-xeplr-tab={m} className={p.tab === m ? 'is-picked' : ''} onClick={() => p.setTab(m)}>
            {m === 'test' ? 'Test keys' : 'Live keys'}{o.mode === m ? <span className="xeplr-payments-dot" title="In use" /> : null}
          </button>
        ))}
      </div>
      <p className={'xeplr-payments-banner' + (live ? ' is-live' : '')}>
        {live ? 'Live keys take real money.' : 'Test keys: no money moves.'}{' '}
        {!inUse ? o.label + ' uses its ' + o.mode + ' keys; these are kept for when you switch.' : o.enabled ? o.label + ' uses these now.' : o.label + ' uses these once it is on.'}
      </p>
      <form id="xeplr-payments-form" onSubmit={p.save} noValidate>
        {groupsOf(o.fields).map((g) => (
          <fieldset key={g.group} className="xeplr-payments-group">
            {g.group ? <legend>{g.group}</legend> : null}
            {g.fields.map((f) => <Field key={f.name} field={f} p={p} />)}
          </fieldset>
        ))}
        {webhookUrl ? (
          <div className="xeplr-payments-webhook">
            <span className="xeplr-payments-label">Webhook address: paste this in {o.label}'s dashboard</span>
            <code id="xeplr-payments-webhook">{webhookUrl(o.gateway)}</code>
          </div>
        ) : null}
        <div className="xeplr-payments-result" aria-live="polite">
          {p.tried ? <span className={p.tried.ok ? 'xeplr-payments-good' : 'xeplr-payments-bad'}>{p.tried.message}</span>
            : checked ? <span className="xeplr-payments-muted">{checked}</span> : null}
        </div>
        <div className="xeplr-payments-actions">
          <button type="button" id="xeplr-payments-test" disabled={p.testing} onClick={p.testKeys}>{p.testing ? 'Testing…' : 'Test keys'}</button>
          <button type="submit" id="xeplr-payments-save" className="xeplr-payments-primary" disabled={p.busy === 'keys' || !p.changed}>{p.busy === 'keys' ? 'Saving…' : 'Save ' + p.tab + ' keys'}</button>
        </div>
      </form>
    </section>
  )
}

/**
 * @param {{ p: ReturnType<import('../usePaymentOptions.js').usePaymentOptions>, title?: string, webhookUrl?: (gateway: string) => string }} props
 */
export function PaymentOptionsScreen({ p, title = 'Payment options', webhookUrl }) {
  return (
    <div className="xeplr-payments">
      <div className="xeplr-payments-top">
        <h1 className="xeplr-payments-title">{title}</h1>
        <span className="xeplr-payments-muted">For the whole app. Turn gateways on, pick the default, and keep test and live keys side by side.</span>
      </div>
      {p.error ? <p className="xeplr-payments-bad" role="alert">{p.error}</p> : null}
      {!p.list ? (p.error ? null : <p className="xeplr-payments-muted">Loading…</p>) : !p.list.length ? (
        <p className="xeplr-payments-muted">This app offers no payment gateways.</p>
      ) : (
        <div className="xeplr-payments-body">
          <ul id="xeplr-payments-list" className="xeplr-payments-list">
            {p.list.map((o) => <Card key={o.gateway} option={o} p={p} />)}
          </ul>
          {p.open ? <Keys p={p} webhookUrl={webhookUrl} /> : null}
        </div>
      )}
    </div>
  )
}
