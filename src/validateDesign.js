// WHAT A PAYMENT OPTIONS DESIGN MUST HAVE — a design missing any of these is
// not drawn: the page says what is missing instead (pages.jsx). `when` asks the
// controller what is open, so a rule counts only then.
const someOn = (p) => Boolean(p.list && p.list.length)
const opened = (p) => Boolean(p.open)

export const PAYMENT_OPTIONS_RULES = [
  { selector: '#xeplr-payments-list', label: 'The list of gateways (id="xeplr-payments-list")', when: someOn },
  { selector: '#xeplr-payments-list [data-xeplr-gateway]', label: 'A card per gateway (data-xeplr-gateway="<name>") inside the list', when: someOn },
  { selector: '[data-xeplr-gateway] [role="switch"]', label: 'An on/off switch (role="switch") on each gateway\'s card', when: someOn },
  { selector: '[data-xeplr-gateway] [data-xeplr-mode="test"]', label: 'A Test choice (data-xeplr-mode="test") on each gateway\'s card', when: someOn },
  { selector: '[data-xeplr-gateway] [data-xeplr-mode="live"]', label: 'A Live choice (data-xeplr-mode="live") on each gateway\'s card', when: someOn },
  { selector: '[data-xeplr-tab="test"]', label: 'A tab for the test keys (data-xeplr-tab="test")', when: opened },
  { selector: '[data-xeplr-tab="live"]', label: 'A tab for the live keys (data-xeplr-tab="live")', when: opened },
  { selector: '#xeplr-payments-form #xeplr-payments-save', label: 'The Save button (id="xeplr-payments-save") inside the form (id="xeplr-payments-form")', when: opened },
  { selector: '#xeplr-payments-form #xeplr-payments-test', label: 'The "Test keys" button (id="xeplr-payments-test") inside the form', when: opened },
  { selector: '#xeplr-payments-form input[type="password"]', label: 'Secrets typed in a password box, never shown as text, inside the form',
    when: (p) => Boolean(p.open && p.open.fields.some((f) => f.secret)) }
]
