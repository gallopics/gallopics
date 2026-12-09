/**
 * Stripe sends the buyer back to /cart/success?session_id=cs_…. That id opens
 * the order (with the buyer's email) without a login, so it must not stay in
 * the address bar, where analytics, history and shared links would keep it.
 * It is kept for this tab instead, so a reload still finds the order.
 */
const SUCCESS_PATH = "/cart/success"
const STORAGE_KEY = "gallopics:checkoutSessionId"

let currentSessionId: string | null = null

/** Keeps the id for this tab (sessionStorage is per tab, cleared when it closes) */
function rememberCheckoutSessionId(sessionId: string) {
  currentSessionId = sessionId
  try {
    sessionStorage.setItem(STORAGE_KEY, sessionId)
  } catch {
    // Storage blocked: the id still lives until the page is reloaded
  }
}

/** The id taken from the address, or the one this tab saw last */
export function getCheckoutSessionId(): string | null {
  if (currentSessionId) return currentSessionId
  try {
    return sessionStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

/**
 * Runs before analytics loads (main.tsx), so not even the first page view
 * records the id: moves it from the address into this tab's memory.
 */
export function takeCheckoutSessionIdFromUrl() {
  // The router also shows the page at "/cart/success/"
  if (window.location.pathname.replace(/\/+$/, "") !== SUCCESS_PATH) return
  const url = new URL(window.location.href)
  const sessionId = url.searchParams.get("session_id")
  if (!sessionId) return
  rememberCheckoutSessionId(sessionId)
  url.searchParams.delete("session_id")
  window.history.replaceState(
    window.history.state,
    "",
    url.pathname + url.search + url.hash
  )
}
