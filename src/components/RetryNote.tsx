import { Button } from "@/components/ui/button"

/** A short failure message with a "Try again" link */
export function RetryNote({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  return (
    <span className="inline-flex items-center gap-1">
      {message}
      <Button variant="link" size="xs" className="px-0" onClick={onRetry}>
        Try again
      </Button>
    </span>
  )
}
