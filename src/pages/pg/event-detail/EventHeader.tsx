import { Link, useLocation } from "react-router"
import { ArrowLeft, Info, UploadCloud } from "lucide-react"

import { cn } from "@/lib/utils"
import type { PgEvent } from "@/context/PhotographerContext"
import { useWorkspace } from "@/context/WorkspaceContext"
import { Button, buttonVariants } from "@/components/ui/button"
import { ActionCluster } from "@/components/HeaderActions"
import { TitleHeader } from "@/components/TitleHeader"
import { WorkspaceTabs } from "@/components/WorkspaceTabs"

/** Title with back and info buttons, the public page link and the published count */
export function EventHeader({
  event,
  publishedCount,
  onInfo,
}: {
  event: PgEvent
  publishedCount: number
  onInfo: () => void
}) {
  const { basePath } = useWorkspace()
  const location = useLocation()
  // The Events tab to go back to
  const fromTab = (location.state as { fromTab?: string } | null)?.fromTab
  return (
    <TitleHeader
      compact
      variant="workspace"
      className="border-b-0"
      title={
        // Back and info look 26px; their ::after makes a 44px tap target
        <div className="flex items-center gap-2">
          <Link
            to={`${basePath}/events`}
            state={{ tab: fromTab }}
            className={cn(
              buttonVariants({ variant: "ghost", size: "icon-sm" }),
              "relative size-6.5 after:absolute after:-inset-2.25"
            )}
            title="Back to events"
            aria-label="Back to events"
          >
            <ArrowLeft className="size-4.5" />
          </Link>
          {event.title}
          <Button
            variant="ghost"
            size="icon-sm"
            className="relative size-6.5 after:absolute after:-inset-2.25"
            onClick={onInfo}
            aria-label="Event details"
          >
            <Info className="size-4.5" />
          </Button>
        </div>
      }
      // Indented past the back button, so the date lines up with the title
      topSubtitle={<span className="pl-8.5">{event.dateRange}</span>}
      avatar={event.logo}
      avatarShape="square"
      rightContent={
        <ActionCluster>
          {basePath === "/pg" && (
            <Link
              to={`/event/${event.id}`}
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              View public page
            </Link>
          )}
          <div className="flex flex-col items-start rounded-xl bg-muted px-4 py-2 whitespace-nowrap text-muted-foreground">
            <span className="text-[0.6875rem] leading-[1.2] font-semibold opacity-80">
              Published
            </span>
            <span className="text-sm leading-[1.2] font-bold text-foreground">
              {publishedCount}
            </span>
          </div>
        </ActionCluster>
      }
    />
  )
}

export type EventTab = "uploads" | "classes"

function TabCount({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex h-4.5 min-w-5 items-center justify-center rounded-full border border-transparent bg-background px-1.5 text-xs font-bold text-muted-foreground in-data-active:border-primary/20 in-data-active:bg-primary/10 in-data-active:text-primary">
      {children}
    </span>
  )
}

/** The Uploads and Classes tabs with their counts, and the Upload button */
export function UploadsTabRow({
  count,
  classCount,
  tab,
  onTabChange,
  canUpload,
  onUpload,
}: {
  count: number
  /** Classes in the schedule; unset hides the Classes tab, null shows it loading */
  classCount?: number | null
  tab: EventTab
  onTabChange: (tab: EventTab) => void
  canUpload: boolean
  onUpload: () => void
}) {
  return (
    <div className="border-b bg-card/95 backdrop-blur-sm">
      <div className="container flex items-center">
        <WorkspaceTabs
          // old .tab-btn: 14px 24px padding, 14px/21px, 2px underline overlapping the row border
          // Two tabs and the Upload button fit 393px with 16px side padding
          triggerClassName="-mb-px group-data-[variant=line]/tabs-list:h-auto group-data-[variant=line]/tabs-list:px-6 max-sm:group-data-[variant=line]/tabs-list:px-2 group-data-[variant=line]/tabs-list:pt-3.5 group-data-[variant=line]/tabs-list:pb-4 group-data-[variant=line]/tabs-list:leading-normal"
          tabs={[
            {
              value: "uploads",
              label: (
                <>
                  Uploads
                  <TabCount>{count}</TabCount>
                </>
              ),
            },
            ...(classCount !== undefined
              ? [
                  {
                    value: "classes" as const,
                    label: (
                      <>
                        Classes
                        {classCount !== null && (
                          <TabCount>{classCount}</TabCount>
                        )}
                      </>
                    ),
                  },
                ]
              : []),
          ]}
          value={tab}
          onChange={onTabChange}
        />

        {/* Brand pill at the old 36px height; hidden when the booking was cancelled */}
        {canUpload && (
          <Button size="sm" className="ml-auto text-sm" onClick={onUpload}>
            <UploadCloud />
            Upload
          </Button>
        )}
      </div>
    </div>
  )
}
