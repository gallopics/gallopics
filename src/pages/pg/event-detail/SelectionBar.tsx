import { Pencil, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"

/** Actions for the selected photos; sticks under the site header */
export function SelectionBar({
  selectedCount,
  onEdit,
  onDelete,
  onClear,
}: {
  selectedCount: number
  onEdit: () => void
  onDelete: () => void
  onClear: () => void
}) {
  return (
    // Padding (and a matching negative margin) keeps the buttons off the bar's edge
    // As tall as the count line it replaces (margins included): the photos stay put
    <div className="sticky top-(--site-header-height) z-30 -mx-3 mt-0.5 mb-2.5 flex min-h-12 items-center justify-end gap-2 bg-background px-3 shadow-sm">
      <span className="mr-4 text-[0.8125rem] font-semibold whitespace-nowrap text-foreground">
        {selectedCount} selected
      </span>

      <Button
        variant="outline"
        size="icon"
        className={roundButton}
        onClick={onEdit}
        title="Edit selection"
        aria-label="Edit selection"
      >
        <Pencil className="size-4.5" />
      </Button>

      <Button
        variant="destructive"
        size="icon"
        className={roundDanger}
        onClick={onDelete}
        title="Delete selection"
        aria-label="Delete selection"
      >
        <Trash2 className="size-4.5" />
      </Button>

      <Separator
        orientation="vertical"
        className="mr-2 ml-4 h-6 data-vertical:self-center"
      />

      <Button variant="ghost" size="sm" className="px-3" onClick={onClear}>
        Clear
      </Button>
    </div>
  )
}

// Old round 40px header buttons in the selection bar
const roundButton = "size-10 text-muted-foreground"

const roundDanger = "size-10 border-destructive/20 hover:border-destructive"
