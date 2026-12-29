import { useEffect, useState } from "react"

/** Smaller differences are ignored: the Date header only has whole seconds */
const MAX_IGNORED_DIFFERENCE_MS = 2_000
const RECHECK_INTERVAL_MS = 30_000

/**
 * How far the device clock is behind the server's (negative: ahead), from the
 * Date header nginx adds to every response. 0 when the device clock is fine.
 */
async function fetchClockOffset(
  signal: AbortSignal,
  currentOffset: number
): Promise<number> {
  const sentAt = Date.now()
  const startedAt = performance.now()
  const response = await fetch(import.meta.env.BASE_URL, {
    method: "HEAD",
    cache: "no-store",
    signal,
  })
  const receivedAt = Date.now()

  const serverSecond = Date.parse(response.headers.get("Date") ?? "")
  if (Number.isNaN(serverSecond)) throw new Error("No Date header")

  // The larger one: Date.now() is wrong when the device clock is changed during
  // the request, and performance.now() can stop while the phone sleeps
  const halfRoundTrip =
    Math.max(receivedAt - sentAt, performance.now() - startedAt) / 2
  // +500: the header cuts off the milliseconds, so the middle of that second
  const offset = serverSecond + 500 + halfRoundTrip - receivedAt

  // On a slow connection the measurement itself can be off by half the round
  // trip; it must never "correct" a device clock that is right
  const possibleError = halfRoundTrip + 500
  // Nor may it replace a good correction that it doesn't contradict
  if (Math.abs(offset - currentOffset) <= possibleError) return currentOffset
  return Math.abs(offset) > Math.max(MAX_IGNORED_DIFFERENCE_MS, possibleError)
    ? offset
    : 0
}

/**
 * The current time, updated exactly when the second changes. Starts with the
 * device clock and corrects it when the server shows that it is wrong.
 * Re-renders every second, so use it in a small component.
 */
export function useAccurateNow(): Date {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    let offset = 0
    let timer: number | undefined
    let request: AbortController | undefined

    const tick = () => {
      window.clearTimeout(timer)
      const current = Date.now() + offset
      setNow(current)
      timer = window.setTimeout(tick, 1000 - (current % 1000))
    }

    const checkOffset = async () => {
      request?.abort()
      const { signal } = (request = new AbortController())
      try {
        const measured = await fetchClockOffset(signal, offset)
        if (signal.aborted) return
        offset = measured
        tick()
      } catch {
        // No connection: keep the last known offset (the device clock at first)
      }
    }

    // Timers stop while the phone is locked or the tab is in the background
    const refresh = () => {
      if (document.visibilityState !== "visible") return
      tick()
      void checkOffset()
    }

    refresh()
    // Also retries after a failed request and notices a changed device clock
    const recheck = window.setInterval(refresh, RECHECK_INTERVAL_MS)
    document.addEventListener("visibilitychange", refresh)

    return () => {
      window.clearTimeout(timer)
      window.clearInterval(recheck)
      document.removeEventListener("visibilitychange", refresh)
      request?.abort()
    }
  }, [])

  return new Date(now)
}
