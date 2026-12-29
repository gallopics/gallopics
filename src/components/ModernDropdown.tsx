import { cn } from "@/lib/utils"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
  ComboboxValue,
} from "@/components/ui/combobox"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

/* Old ModernDropdown API on top of shadcn Select (or Combobox with search). */

export interface DropdownOption {
  label: string
  subtext?: string
  /** Longer explanation shown under the label in the list */
  description?: string
  value: string
  icon?: React.ReactNode
  /** How many items it leaves, at the end of its row in the list */
  count?: number
  disabled?: boolean
}

interface ModernDropdownProps {
  id?: string
  onBlur?: () => void
  /** `pill`: read out before the value; form fields have their own <label> */
  label?: string
  value: string
  options: DropdownOption[]
  onChange: (value: string) => void
  icon?: React.ReactNode
  placeholder?: string
  searchPlaceholder?: string
  showSearch?: boolean
  /** `pill`: 40px rounded filter chip; `default`: form field */
  variant?: "default" | "pill"
  /** `pill`: the filter is on */
  active?: boolean
  disabled?: boolean
  className?: string
  contentClassName?: string
  wrapLabels?: boolean
}

const pillTrigger =
  "h-10! w-auto min-w-0 gap-2 rounded-full bg-card px-4 font-medium shadow-none hover:border-border hover:bg-background max-md:h-11! data-popup-open:border-primary"

const activePill =
  "border-primary bg-primary/8 text-primary hover:border-primary hover:bg-primary/12 [&>svg]:text-primary"

function OptionContent({
  option,
  inList,
  pill,
  wrapLabels,
}: {
  option: DropdownOption
  inList?: boolean
  /** Pill trigger: old 16px icon slot */
  pill?: boolean
  wrapLabels?: boolean
}) {
  return (
    <span
      className={cn(
        "flex min-w-0 items-center",
        inList ? "flex-1 gap-3" : "gap-2"
      )}
    >
      {option.icon && (
        <span
          className={cn(
            "flex shrink-0 items-center justify-center",
            pill ? "w-4 text-base" : "w-5 text-[1.1em]"
          )}
        >
          {option.icon}
        </span>
      )}
      <span
        className={cn(
          "flex min-w-0 flex-col text-left",
          // Trigger: old default trigger (14px medium label, 12px subtext, 1.5 line height)
          inList ? "gap-0.5 leading-normal" : "gap-1 leading-normal"
        )}
      >
        <span
          className={cn(
            wrapLabels ? "line-clamp-2 whitespace-normal" : "truncate",
            !inList && "font-medium"
          )}
        >
          {option.label}
        </span>
        {option.subtext && (
          <span
            className={cn(
              "text-xs leading-normal font-normal text-muted-foreground"
            )}
          >
            {option.subtext}
          </span>
        )}
        {inList && option.description && (
          <span className="text-xs leading-normal font-normal whitespace-normal text-muted-foreground/70">
            {option.description}
          </span>
        )}
      </span>
      {inList && option.count !== undefined && (
        <span className="ml-auto text-xs font-normal text-muted-foreground">
          {option.count}
        </span>
      )}
    </span>
  )
}

export function ModernDropdown({
  id,
  onBlur,
  label,
  value,
  options,
  onChange,
  icon,
  placeholder = "Select",
  searchPlaceholder = "Search...",
  showSearch = false,
  variant = "default",
  active = false,
  disabled = false,
  className,
  contentClassName,
  wrapLabels = false,
}: ModernDropdownProps) {
  const isPill = variant === "pill"
  const selected = options.find((o) => o.value === value) ?? null
  const pillLabel =
    isPill && label ? `${label}: ${selected?.label ?? placeholder}` : undefined

  const triggerContent = (
    <>
      {icon && <span className="flex shrink-0 items-center">{icon}</span>}
      {selected ? (
        <OptionContent
          option={selected}
          pill={isPill}
          wrapLabels={wrapLabels && !isPill}
        />
      ) : (
        <span className={isPill ? undefined : "text-muted-foreground"}>
          {placeholder}
        </span>
      )}
    </>
  )

  if (showSearch) {
    return (
      <Combobox
        items={options}
        value={selected}
        onValueChange={(option: DropdownOption | null) => {
          if (option) onChange(option.value)
        }}
        itemToStringLabel={(option: DropdownOption) => option.label}
        isItemEqualToValue={(a: DropdownOption, b: DropdownOption) =>
          a.value === b.value
        }
        disabled={disabled}
      >
        <ComboboxTrigger
          id={id}
          onBlur={onBlur}
          aria-label={pillLabel}
          className={cn(
            "flex h-11 w-full items-center justify-between gap-2 rounded-md border border-border bg-card px-4 text-sm text-foreground transition-all outline-none hover:border-muted-foreground/50 focus-visible:border-ring focus-visible:ring-4 focus-visible:ring-ring/8 disabled:opacity-50 data-popup-open:border-ring data-popup-open:ring-4 data-popup-open:ring-ring/8",
            isPill && pillTrigger,
            isPill && active && activePill,
            className
          )}
        >
          <ComboboxValue>{triggerContent}</ComboboxValue>
        </ComboboxTrigger>
        <ComboboxContent
          align="start"
          className={cn("min-w-60", contentClassName)}
        >
          <ComboboxInput showTrigger={false} placeholder={searchPlaceholder} />
          <ComboboxEmpty>No results</ComboboxEmpty>
          <ComboboxList>
            {(option: DropdownOption) => (
              <ComboboxItem
                key={option.value}
                value={option}
                disabled={option.disabled}
              >
                <OptionContent option={option} inList wrapLabels={wrapLabels} />
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    )
  }

  return (
    <Select
      items={options}
      value={value}
      onValueChange={(next) => onChange(String(next))}
      disabled={disabled}
    >
      <SelectTrigger
        id={id}
        onBlur={onBlur}
        aria-label={pillLabel}
        size={isPill ? "sm" : "default"}
        className={cn(
          "w-full",
          // Default trigger grows with a two-line option (old min-h-11 py-2.5)
          !isPill && "h-auto min-h-11 py-2.5 data-[size=default]:h-auto",
          isPill && pillTrigger,
          isPill && active && activePill,
          className
        )}
      >
        <SelectValue>{() => triggerContent}</SelectValue>
      </SelectTrigger>
      <SelectContent align="start" className={cn("min-w-60", contentClassName)}>
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            className={cn(option.description && "items-start py-3")}
          >
            <OptionContent option={option} inList wrapLabels={wrapLabels} />
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
