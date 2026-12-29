import { Search, X } from "lucide-react"

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"

interface SearchInputProps {
  value: string
  onChange: (value: string) => void
  placeholder: string
}

/** Pill search field with a clear button; ScopedSearchBar looks the same and adds suggestions. */
export function SearchInput({
  value,
  onChange,
  placeholder,
}: SearchInputProps) {
  return (
    <InputGroup className="h-10 rounded-full border-border hover:border-border max-md:h-11">
      <InputGroupInput
        type="text"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        // 16px on phones: iOS zooms in on smaller fields
        className="truncate px-3 text-sm max-md:text-base"
      />
      <InputGroupAddon>
        <Search className="size-4.5" />
      </InputGroupAddon>
      {value && (
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            size="icon-sm"
            aria-label="Clear search"
            onClick={() => onChange("")}
            className="-mr-1.5 rounded-full"
          >
            <X />
          </InputGroupButton>
        </InputGroupAddon>
      )}
    </InputGroup>
  )
}
