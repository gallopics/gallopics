import { useMemo, useRef, useState } from "react"
import { Combobox as ComboboxPrimitive } from "@base-ui/react"
import { ChevronRight, Image, Search, X } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import {
  Combobox,
  ComboboxCollection,
  ComboboxContent,
  ComboboxGroup,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
} from "@/components/ui/combobox"
import { HorseIcon } from "@/components/icons/HorseIcon"
import { RiderIcon } from "@/components/icons/RiderIcon"

/**
 * Search field with rider, horse or photo suggestions. Typing filters the
 * page; picking a suggestion fills it in.
 */
export interface ScopedSearchOption {
  label: string
  value: string
  type: GroupKey
  subtitle?: string
}

interface ScopedSearchBarProps {
  placeholder: string
  value: string
  onChange: (value: string) => void
  options: ScopedSearchOption[]
}

type GroupKey = "rider" | "horse" | "photo"

const GROUP_ORDER: GroupKey[] = ["rider", "horse", "photo"]
const GROUP_LABELS: Record<GroupKey, string> = {
  rider: "Riders",
  horse: "Horses",
  photo: "Photos",
}

const GROUP_ICONS = { rider: RiderIcon, horse: HorseIcon, photo: Image }

const ICON_BOX: Partial<Record<GroupKey, string>> = {
  rider: "bg-[#7c3aed]/8 text-[#7c3aed]!",
  horse: "bg-[#E65100]/8 text-[#E65100]!",
}

export function ScopedSearchBar({
  placeholder,
  value,
  onChange,
  options,
}: ScopedSearchBarProps) {
  const [open, setOpen] = useState(false)
  const barRef = useRef<HTMLDivElement>(null)

  const groups = useMemo(() => {
    const term = value.trim().toLowerCase()
    const matches = options.filter((opt) =>
      opt.label.toLowerCase().includes(term)
    )
    return GROUP_ORDER.map((key) => ({
      value: key,
      items: matches.filter((opt) => opt.type === key),
    })).filter((group) => group.items.length > 0)
  }, [options, value])

  const renderItem = (opt: ScopedSearchOption) => {
    const Icon = GROUP_ICONS[opt.type]
    return (
      <ComboboxItem
        key={opt.value}
        value={opt}
        className="group/result min-h-13 gap-3 px-4 data-highlighted:bg-primary/4"
      >
        <span
          className={cn(
            // keep the icon colour when the row is highlighted
            "flex size-8 shrink-0 items-center justify-center rounded-full border border-black/3 **:text-inherit!",
            ICON_BOX[opt.type] ?? "bg-muted text-muted-foreground!"
          )}
        >
          <Icon size={16} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-sm font-medium text-foreground!">
            {opt.label}
          </span>
          {opt.subtitle && (
            <span className="mt-px truncate text-xs text-muted-foreground!">
              {opt.subtitle}
            </span>
          )}
        </span>
        <ChevronRight className="size-3.5 -translate-x-1 text-border! opacity-0 transition-all group-data-highlighted/result:translate-x-0 group-data-highlighted/result:opacity-100" />
      </ComboboxItem>
    )
  }

  return (
    <Combobox
      items={groups}
      filter={null}
      value={null}
      onValueChange={(option: ScopedSearchOption | null) => {
        if (!option) return
        onChange(option.value)
        setOpen(false)
      }}
      itemToStringLabel={(opt: ScopedSearchOption) => opt.label}
      inputValue={value}
      onInputValueChange={(next, details) => {
        // Base UI empties the input on close (value is always null); keep it
        if (details.reason === "input-clear") return
        if (details.reason === "escape-key") setOpen(false)
        onChange(next)
      }}
      // Without suggestions the list stays closed: the page itself may still
      // have matches (e.g. a photo ID)
      open={open && groups.length > 0}
      onOpenChange={setOpen}
      openOnInputClick
    >
      <div
        ref={barRef}
        className="flex h-10 items-center rounded-full border bg-card px-4 transition-all focus-within:border-ring focus-within:ring-4 focus-within:ring-ring/8 max-md:h-11"
      >
        <Search className="mr-3 size-4.5 shrink-0 text-muted-foreground" />
        <ComboboxPrimitive.Input
          aria-label={placeholder}
          placeholder={placeholder}
          // Closed for lack of suggestions: Clear filters must not bring them back
          onBlur={() => {
            if (groups.length === 0) setOpen(false)
          }}
          // 16px on phones: iOS zooms in on smaller fields
          className="h-full min-w-0 flex-1 truncate border-none bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground max-md:text-base"
        />
        {value && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Clear search"
            onClick={() => onChange("")}
            className="-mr-2.5 ml-1"
          >
            <X />
          </Button>
        )}
      </div>

      <ComboboxContent anchor={barRef} className="max-h-95" sideOffset={4}>
        <ComboboxList className="max-h-[min(380px,var(--available-height))]">
          {(group: { value: GroupKey; items: ScopedSearchOption[] }) => (
            <ComboboxGroup
              key={group.value}
              items={group.items}
              className="border-b border-black/5 pb-1 last:border-b-0 last:pb-0"
            >
              <ComboboxLabel className="px-4 pt-3 pb-1 font-bold tracking-[0.08em] uppercase">
                {GROUP_LABELS[group.value]}
              </ComboboxLabel>
              <ComboboxCollection>{renderItem}</ComboboxCollection>
            </ComboboxGroup>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  )
}
