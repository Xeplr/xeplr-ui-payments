// @xeplr/ui-payments — the Payment options page of a xeplr app, over
// @xeplr/payments/options' routes. Use the page as it is, the controller with
// your own design, or the model with no React at all.

// Model (also alone: '@xeplr/ui-payments/model')
export * from './model.js'
// Controller
export { usePaymentOptions } from './usePaymentOptions.js'
// Design and its rules
export { PaymentOptionsScreen } from './designs/PaymentOptionsScreen.jsx'
export { PAYMENT_OPTIONS_RULES } from './validateDesign.js'
// Page
export { PaymentOptionsPage } from './pages.jsx'
