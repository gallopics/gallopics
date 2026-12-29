import { cn } from "@/lib/utils"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"

interface TabItem<T extends string> {
  id: T
  label: string
  /** Shown beside the label */
  count?: number
}

interface PageTabsProps<T extends string> {
  tabs: TabItem<T>[]
  activeTab: T
  onChange: (tabId: T) => void
  /** e.g. `border-b-0` when the row around the tabs has the line */
  className?: string
}

/** Underline tabs, the same on every page */
export function PageTabs<T extends string>({
  tabs,
  activeTab,
  onChange,
  className,
}: PageTabsProps<T>) {
  return (
    <Tabs value={activeTab} onValueChange={(value) => onChange(value as T)}>
      <TabsList variant="line" className={cn("gap-7 max-md:gap-5", className)}>
        {tabs.map((tab) => (
          <TabsTrigger
            key={tab.id}
            value={tab.id}
            className="group-data-[variant=line]/tabs-list:h-12 group-data-[variant=line]/tabs-list:py-0 group-data-[variant=line]/tabs-list:text-[0.9375rem] group-data-[variant=line]/tabs-list:data-active:font-medium"
          >
            {tab.label}
            {tab.count !== undefined && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-muted px-1.5 text-xs font-semibold in-data-active:bg-primary/8">
                {tab.count}
              </span>
            )}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}
