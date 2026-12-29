import { useEffect, useEffectEvent, useState } from "react"
import { useLocation, useSearchParams } from "react-router"

/**
 * Values kept in the page's address, so Back, a reload and a shared link
 * restore them. A value equal to its default stays out of the address.
 */
export function useUrlParams<T extends Record<string, string>>(defaults: T) {
  const [params, setParams] = useSearchParams()
  const { pathname, state } = useLocation()

  const values = Object.fromEntries(
    Object.entries(defaults).map(([key, value]) => [
      key,
      params.get(key) ?? value,
    ])
  ) as T

  const update = (changes: Partial<T>) => {
    // A late write (the search waits for a pause) must not undo leaving the page
    if (window.location.pathname !== pathname) return
    // The address itself, not the last render's params: two updates in a row
    // would drop the first one
    const next = new URLSearchParams(window.location.search)
    Object.entries(changes).forEach(([key, value]) => {
      if (value === defaults[key]) next.delete(key)
      else next.set(key, value)
    })
    // The router drops the page's state (where Back goes) unless it's passed on
    setParams(next, { replace: true, state })
  }

  return [values, update] as const
}

/** A value the address got wrong (an old or mistyped link) counts as the default */
export const validOption = (
  value: string,
  options: { value: string }[],
  fallback: string
) => (options.some((option) => option.value === value) ? value : fallback)

const NO_SEARCH = { q: "" }

/**
 * A page's search text, kept in its address as `q`. `text` follows every key;
 * `query` (the address) follows once typing pauses.
 */
export function useUrlSearch() {
  const { pathname } = useLocation()
  const [{ q: query }, update] = useUrlParams(NO_SEARCH)
  const [text, setText] = useState(query)
  // The address changes for two reasons: our own write, which must not undo
  // letters typed since, and a link or Clear, which replaces the text
  const [seen, setSeen] = useState(query)
  const [written, setWritten] = useState(query)
  // The same page for another event starts with that event's own search
  const [seenPath, setSeenPath] = useState(pathname)
  if (pathname !== seenPath) {
    setSeenPath(pathname)
    setSeen(query)
    setWritten(query)
    setText(query)
  } else if (query !== seen) {
    setSeen(query)
    if (query !== written) {
      setWritten(query)
      setText(query)
    }
  }

  const next = text.trim() ? text : ""
  const write = (value: string) => {
    setWritten(value)
    update({ q: value })
  }
  const writeAfterPause = useEffectEvent(write)
  useEffect(() => {
    if (next === query) return
    const timer = window.setTimeout(() => writeAfterPause(next), 250)
    return () => window.clearTimeout(timer)
  }, [next, query, pathname])

  /** At once, together with the page's other filters */
  const clear = () => {
    setText("")
    write("")
  }

  /** Writes without the pause, for a link that leads back to this address */
  const flush = () => {
    if (next !== query) write(next)
  }

  return { text, setText, query, clear, flush }
}
