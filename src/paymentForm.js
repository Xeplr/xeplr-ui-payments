// THE KEYS FORM — pure: what one gateway's form holds for one mode, what is
// wrong with it, and what is sent. No React.
//
// A gateway's `fields` come from the server (its settings list). A secret is
// never sent back: `keys[mode].secretsSet` only names the saved ones, so its
// box starts empty and an empty box keeps the saved one.

export const MODES = ['test', 'live']

/** The form for one mode: the saved plain values, every secret empty. */
export function formOf(option, mode) {
  const saved = (option && option.keys && option.keys[mode] && option.keys[mode].values) || {}
  const values = {}
  for (const f of (option && option.fields) || []) values[f.name] = f.secret ? '' : (saved[f.name] == null ? '' : String(saved[f.name]))
  return values
}

/** The fields in their groups, in the order they come: [{ group, fields }]. */
export function groupsOf(fields) {
  const out = []
  for (const f of fields || []) {
    const name = f.group || ''
    let g = out.find((x) => x.group === name)
    if (!g) { g = { group: name, fields: [] }; out.push(g) }
    g.fields.push(f)
  }
  return out
}

export function isSaved(option, mode, name) {
  return Boolean(option && option.keys && option.keys[mode] && option.keys[mode].secretsSet.includes(name))
}

/** What an empty secret box says. */
export function keptText(option, mode, field) {
  if (!field.secret) return ''
  return isSaved(option, mode, field.name) ? 'Saved: type to replace' : 'Not saved yet'
}

/** Every problem at once: { name: words }. A saved secret may stay empty. */
export function formProblems(option, mode, values) {
  const out = {}
  for (const f of (option && option.fields) || []) {
    const v = String((values && values[f.name]) || '').trim()
    if (f.required && !v && !(f.secret && isSaved(option, mode, f.name))) out[f.name] = f.label + ' is needed.'
  }
  return out
}

/** Whether anything typed differs from what is saved. */
export function isChanged(option, mode, values) {
  const saved = formOf(option, mode)
  return Object.keys(saved).some((k) => String((values && values[k]) || '').trim() !== saved[k].trim())
}

/** The keys to send for one mode: every plain value (empty clears it), a secret only when typed. */
export function keysOf(option, values) {
  const out = {}
  for (const f of (option && option.fields) || []) {
    const v = String((values && values[f.name]) || '').trim()
    if (f.secret && !v) continue
    out[f.name] = v
  }
  return out
}

/** The save body for one mode's keys. */
export function bodyOf(option, mode, values) {
  return { keys: { [mode]: keysOf(option, values) } }
}

/** One line for a gateway's card: { text, tone: 'good' | 'warn' | 'quiet' | 'bad' }. */
export function statusOf(option) {
  if (!option.enabled) return { text: 'Off', tone: 'quiet' }
  const missing = option.keys[option.mode].missing
  if (missing.length) return { text: 'On, but its ' + option.mode + ' keys are not all entered', tone: 'bad' }
  const checked = option.keys[option.mode].checked
  if (checked && !checked.ok) return { text: 'On · ' + option.mode + ' keys failed their last test', tone: 'bad' }
  return option.mode === 'live' ? { text: 'On · live: real money', tone: 'good' } : { text: 'On · test: no money moves', tone: 'warn' }
}

/** The labels of the live keys still to enter before going live ([] when it can). */
export function liveGaps(option) {
  const missing = option.keys.live.missing
  return option.fields.filter((f) => missing.includes(f.name)).map((f) => f.label)
}

/** "Checked 12 Dec, 14:05: PayU took the key." or null. */
export function checkedText(option, mode, locale) {
  const c = option.keys[mode].checked
  if (!c) return null
  const at = c.at ? new Date(c.at).toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''
  return (c.ok ? 'Worked' : 'Failed') + (at ? ' on ' + at : '') + ': ' + c.message
}
