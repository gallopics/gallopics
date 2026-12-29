import { useRef } from "react"
import { SearchX } from "lucide-react"

import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/EmptyState"
import {
  ModernDropdown,
  type DropdownOption,
} from "@/components/ModernDropdown"

interface FilterBarProps {
  search: React.ReactNode
  /** FilterDropdowns */
  filters?: React.ReactNode
  /** What is shown, e.g. "24 photos"; leave out while loading */
  count?: React.ReactNode
  /** Resets the search and the dropdowns; only while one of them is on */
  onClear?: () => void
  /** At the end of the count line, e.g. "Select all" */
  actions?: React.ReactNode
  /** Takes the place of the count line, e.g. while photos are selected */
  summary?: React.ReactNode
}

/**
 * The filters above every list: search, dropdowns, then a line with the count.
 * Two rows beside the list (no wrapper), so `summary` can stick while it scrolls.
 */
export function FilterBar({
  search,
  filters,
  count,
  onClear,
  actions,
  summary,
}: FilterBarProps) {
  const countRef = useRef<HTMLDivElement>(null)

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-100 max-w-full max-md:w-full">{search}</div>
        {filters}
      </div>
      {summary ?? (
        <div className="my-3 flex min-h-9 items-center justify-between gap-3 max-md:my-2 max-md:min-h-11">
          <div
            ref={countRef}
            tabIndex={-1}
            className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground outline-none"
          >
            <span role="status">{count}</span>
            {onClear && (
              <>
                {count && <span aria-hidden="true">·</span>}
                <Button
                  variant="link"
                  size="sm"
                  className="px-0 text-sm font-medium max-md:h-11"
                  onClick={() => {
                    // The button goes away: keep the keyboard focus here
                    countRef.current?.focus()
                    onClear()
                  }}
                >
                  Clear filters
                </Button>
              </>
            )}
          </div>
          {actions}
        </div>
      )}
    </>
  )
}

interface FilterDropdownProps {
  /** Read out with the value, e.g. "Class: 1. 60 cm" */
  label: string
  value: string
  /** The value that filters nothing (or the page's normal view) */
  defaultValue: string
  options: DropdownOption[]
  onChange: (value: string) => void
  disabled?: boolean
}

/** A one-value filter; blue while it isn't on its default */
export function FilterDropdown({
  value,
  defaultValue,
  options,
  ...props
}: FilterDropdownProps) {
  return (
    <ModernDropdown
      variant="pill"
      value={value}
      options={options}
      active={value !== defaultValue}
      // The picked option's name can still be loading
      placeholder={props.label}
      showSearch={options.length > 10}
      className="max-w-full md:max-w-85"
      contentClassName="max-w-[min(340px,calc(100vw-32px))]"
      wrapLabels
      {...props}
    />
  )
}

/** The filters leave nothing to show */
export function NoMatches({
  title,
  onClear,
}: {
  /** e.g. "No photos match your filters" */
  title: string
  onClear: () => void
}) {
  return (
    <EmptyState
      icon={<SearchX />}
      title={title}
      className="rounded-xl border bg-card"
    >
      <Button variant="outline" size="md" className="mt-3" onClick={onClear}>
        Clear filters
      </Button>
    </EmptyState>
  )
}
