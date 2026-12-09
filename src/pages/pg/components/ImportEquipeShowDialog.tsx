import { useId, useState } from "react"

import { api, type ApiImportedEvent } from "@/data/apiClient"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogBody,
  DialogCancel,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"

/**
 * The show id from "84011" or a link like
 * "https://online.equipe.com/shows/84011" (also /sv/shows/…, /meetings/…);
 * null when it isn't one of those.
 */
export function parseEquipeShowId(value: string): string | null {
  const text = value.trim()
  if (/^\d+$/.test(text)) return text

  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`)
  } catch {
    return null
  }
  if (!/(^|\.)equipe\.com$/i.test(url.hostname)) return null
  return url.pathname.match(/\/(?:shows|meetings)\/(\d+)(?:\/|$)/)?.[1] ?? null
}

export function ImportEquipeShowDialog({
  open,
  onOpenChange,
  onImported,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onImported: (event: ApiImportedEvent) => void
}) {
  const id = useId()
  const [value, setValue] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  const submit = async () => {
    const showId = parseEquipeShowId(value)
    if (!showId) {
      setError(
        "Enter an Equipe show link (online.equipe.com/shows/84011) or its number (84011)."
      )
      return
    }
    setError(undefined)
    setBusy(true)
    let event: ApiImportedEvent
    try {
      event = await api.importEquipeShow(showId)
    } catch (e) {
      setError(
        e instanceof Error && e.message
          ? e.message
          : "Could not import the show. Try again."
      )
      return
    } finally {
      setBusy(false)
    }
    // Outside the try: an error here is the page's, not the import's
    onOpenChange(false)
    onImported(event)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!busy) onOpenChange(next)
      }}
      onOpenChangeComplete={(next) => {
        if (!next) {
          setValue("")
          setError(undefined)
        }
      }}
    >
      <DialogContent className="sm:max-w-110">
        <DialogHeader>
          <DialogTitle>Import a show from Equipe</DialogTitle>
          <DialogDescription>
            Adds the show to Gallopics so photographers can book it and upload
            photos, also when it is already over. Importing a show again updates
            it.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <form
            id={id}
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              void submit()
            }}
          >
            <fieldset disabled={busy}>
              <Field className="gap-1.5" data-invalid={!!error}>
                <FieldLabel
                  htmlFor={`${id}-show`}
                  className="text-xs font-semibold text-muted-foreground"
                >
                  Equipe show link or id
                </FieldLabel>
                <Input
                  id={`${id}-show`}
                  autoFocus
                  autoComplete="off"
                  inputMode="url"
                  placeholder="https://online.equipe.com/shows/84011"
                  value={value}
                  onChange={(e) => {
                    setError(undefined)
                    setValue(e.target.value)
                  }}
                  aria-invalid={!!error}
                />
                {error ? (
                  <FieldError errors={[{ message: error }]} />
                ) : (
                  <FieldDescription className="text-xs">
                    Paste the link from online.equipe.com, or just the number.
                  </FieldDescription>
                )}
              </Field>
            </fieldset>
          </form>
        </DialogBody>
        <DialogFooter>
          <DialogCancel disabled={busy}>Cancel</DialogCancel>
          <Button type="submit" form={id} disabled={busy || !value.trim()}>
            {busy ? "Importing..." : "Import"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
