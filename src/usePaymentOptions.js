// THE CONTROLLER — the Payment options page's state and handlers. No JSX.
//
//   const p = usePaymentOptions({ api })
//
//   api      createPaymentsApi({ fetch: authFetch, base: '/api/payments' })
//   urlKey   the query key for the open gateway (default 'gateway')
//   tabKey   the query key for which keys are shown, test or live (default 'keys')
//
// → { list, error, open, tab, values, problems, busy, testing, tried, changed,
//     select(gateway), setTab(mode), set(name, value), save(e), testKeys(),
//     toggle(option), setMode(option, mode), makeDefault(option), reload }
//
// The URL decides what is open, so a refresh lands on the same gateway and tab.
// Secrets live only in `values` while typed; a saved one is never sent back.
import { useCallback, useEffect, useRef, useState } from 'react'
import { raiseConfirm, raiseSnackbar } from '@xeplr/ui-utils'
import { useUrlState } from '@xeplr/ui-utils/src/url/useUrlState.js'
import { MODES, formOf, formProblems, isChanged, bodyOf, keysOf, liveGaps } from './paymentForm.js'

export function usePaymentOptions({ api, urlKey = 'gateway', tabKey = 'keys' }) {
  const [openName, setOpenName] = useUrlState(urlKey, { default: '' })
  const [tabName, setTabName] = useUrlState(tabKey, { default: '' })
  // useUrlState gives a new setter as the query changes: effects read the latest from here.
  const setters = useRef({ setOpenName, setTabName })
  setters.current = { setOpenName, setTabName }

  const [list, setList] = useState(null)
  const [error, setError] = useState(null)
  const [values, setValues] = useState({})
  const [shown, setShown] = useState(false)     // problems show once Save was pressed
  const [busy, setBusy] = useState(null)        // what is being saved: 'keys' | '<gateway>'
  const [testing, setTesting] = useState(false)
  const [tried, setTried] = useState(null)      // { ok, message } of the last Test keys, for what is typed
  const testCtl = useRef(null)

  const reload = useCallback((signal) => api.list({ signal }).then((l) => { setList(l); setError(null) })
    .catch((e) => { if (!(signal && signal.aborted)) setError(e.message) }), [api])
  useEffect(() => {
    const ctl = new AbortController()
    reload(ctl.signal)
    return () => ctl.abort()
  }, [reload])

  const open = (list && (list.find((o) => o.gateway === openName) || list[0])) || null
  const tab = MODES.includes(tabName) ? tabName : (open ? open.mode : 'test')

  // A new gateway or tab starts from what is saved; a test still running is stopped.
  const formKey = open ? open.gateway + ':' + tab : ''
  useEffect(() => {
    if (testCtl.current) testCtl.current.abort()
    setValues(open ? formOf(open, tab) : {})
    setShown(false)
    setTried(null)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formKey])
  useEffect(() => () => { if (testCtl.current) testCtl.current.abort() }, [])

  const replace = useCallback((saved) => setList((l) => (l || []).map((o) => {
    if (o.gateway === saved.gateway) return saved
    // The server moves the default: one change can touch every card.
    return saved.isDefault && o.isDefault ? { ...o, isDefault: false } : o
  })), [])

  const select = useCallback((gateway) => setters.current.setOpenName(gateway), [])
  const setTab = useCallback((mode) => setters.current.setTabName(mode), [])
  const set = useCallback((name, value) => { setValues((v) => ({ ...v, [name]: value })); setTried(null) }, [])

  const problems = open && shown ? formProblems(open, tab, values) : {}
  const changed = open ? isChanged(open, tab, values) : false

  const save = useCallback(async (e) => {
    if (e && e.preventDefault) e.preventDefault()
    if (!open) return
    setShown(true)
    if (Object.keys(formProblems(open, tab, values)).length) return
    setBusy('keys')
    try {
      const saved = await api.save(open.gateway, bodyOf(open, tab, values))
      replace(saved)
      setValues(formOf(saved, tab))
      setShown(false)
      raiseSnackbar(open.label + "'s " + tab + ' keys are saved.', { design: 'success' })
      // Moved or default changes elsewhere: read the rest again.
      reload()
    } catch (err) {
      raiseSnackbar(err.message, { design: 'error', duration: 10000 })
    } finally { setBusy(null) }
  }, [api, open, tab, values, replace, reload])

  const testKeys = useCallback(async () => {
    if (!open) return
    if (testCtl.current) testCtl.current.abort()
    const ctl = new AbortController()
    testCtl.current = ctl
    setTesting(true)
    setTried(null)
    try {
      const out = await api.test(open.gateway, { mode: tab, keys: keysOf(open, values) }, { signal: ctl.signal })
      if (!ctl.signal.aborted) {
        setTried(out)
        // A test of the saved keys is kept on the server: show it on the card too.
        if (!isChanged(open, tab, values)) reload()
      }
    } catch (err) {
      if (!ctl.signal.aborted) setTried({ ok: false, message: err.message })
    } finally { if (testCtl.current === ctl) { testCtl.current = null; setTesting(false) } }
  }, [api, open, tab, values, reload])

  const change = useCallback(async (option, body, done) => {
    setBusy(option.gateway)
    try {
      replace(await api.save(option.gateway, body))
      if (done) raiseSnackbar(done, { design: 'success' })
      reload()
    } catch (err) {
      raiseSnackbar(err.message, { design: 'error', duration: 10000 })
    } finally { setBusy(null) }
  }, [api, replace, reload])

  const toggle = useCallback(async (option) => {
    if (option.enabled && option.isDefault) {
      const ok = await raiseConfirm(option.label + ' is the default. Payments will use the next gateway that is on, or stop if none is.', { title: 'Turn ' + option.label + ' off?', confirmLabel: 'Turn off', danger: true })
      if (!ok) return
    }
    return change(option, { enabled: !option.enabled }, option.label + (option.enabled ? ' is off.' : ' is on.'))
  }, [change])

  const setMode = useCallback(async (option, mode) => {
    if (option.mode === mode) return
    if (mode === 'live') {
      const gaps = liveGaps(option)
      if (gaps.length) {
        select(option.gateway)
        setTab('live')
        raiseSnackbar('Enter ' + option.label + "'s live " + gaps.join(', ') + ' first.', { design: 'error', duration: 8000 })
        return
      }
      const ok = await raiseConfirm('Customers will pay real money through ' + option.label + ', with its live keys.', { title: 'Switch ' + option.label + ' to live?', confirmLabel: 'Go live' })
      if (!ok) return
    }
    return change(option, { mode }, option.label + ' uses its ' + mode + ' keys now.')
  }, [change, select, setTab])

  const makeDefault = useCallback((option) => change(option, { isDefault: true }, option.label + ' is the default.'), [change])

  return { list, error, open, tab, values, problems, busy, testing, tried, changed, select, setTab, set, save, testKeys, toggle, setMode, makeDefault, reload }
}
