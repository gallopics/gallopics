import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link, useNavigate } from "react-router"
import { useAuth as useClerkAuth } from "@clerk/clerk-react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  AlertCircle,
  CalendarPlus,
  CalendarX2,
  Check,
  Clock,
  Download,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react"

import { getEventSortTime, isPreviousEventDate } from "@/lib/eventDates"
import { plural } from "@/lib/plural"
import { assetUrl, cn } from "@/lib/utils"
import { useUrlParams, useUrlSearch } from "@/hooks/useUrlParams"
import { usePhotoEvents } from "@/hooks/useWorkspaceData"
import { useAuth } from "@/context/AuthContext"
import type { PgEvent, Photo } from "@/context/PhotographerContext"
import { useWorkspace } from "@/context/WorkspaceContext"
import {
  api,
  ApiError,
  type ApiEvent,
  type ApiImportedEvent,
} from "@/data/apiClient"
import { mapApiEventToEventData } from "@/data/eventsApi"
import { eventKeys, eventsListQueryOptions } from "@/data/queries/events"
import {
  bookingsQueryOptions,
  myPhotosQueryOptions,
  photographerKeys,
} from "@/data/queries/photographer"
import type { EventData } from "@/types"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { toast } from "@/components/ui/toast"
import { ConfirmDialog } from "@/components/ConfirmDialog"
import { EmptyState } from "@/components/EmptyState"
import { FilterBar, NoMatches } from "@/components/FilterBar"
import { PageTabs } from "@/components/PageTabs"
import { SearchInput } from "@/components/SearchInput"
import { TitleHeader } from "@/components/TitleHeader"
import { ImportEquipeShowDialog } from "@/pages/pg/components/ImportEquipeShowDialog"
import {
  PgEventCard,
  PgEventCardSkeleton,
} from "@/pages/pg/components/PgEventCard"

type EventsView = "my" | "upcoming" | "previous" | "live" | "past"

const ADMIN_TABS: { id: EventsView; label: string }[] = [
  { id: "live", label: "Live events" },
  { id: "upcoming", label: "Current" },
  { id: "past", label: "Past events" },
]
const PHOTOGRAPHER_TABS: { id: EventsView; label: string }[] = [
  { id: "my", label: "My events" },
  { id: "upcoming", label: "Current" },
  { id: "previous", label: "Previous" },
]

/** "Open" / "Closed" pill showing whether applications are welcomed */
function ApplicationsTag({ open }: { open: boolean }) {
  return (
    <Badge
      variant="secondary"
      className="h-auto gap-1.5 px-2.5 py-0.75 text-[0.6875rem] font-bold tracking-[0.05em] text-[#bbb] uppercase"
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          open
            ? "bg-success shadow-[0_0_0_2px_color-mix(in_oklab,var(--success)_20%,transparent)]"
            : "bg-destructive shadow-[0_0_0_2px_color-mix(in_oklab,var(--destructive)_20%,transparent)]"
        )}
      />
      {open ? "Open" : "Closed"}
    </Badge>
  )
}

/** Loading placeholder shaped like an event row of the Current / Previous tabs */
function EventRowSkeleton() {
  // Bars sit inline in text lines, so each line keeps its real height
  const bar = "inline-block h-[0.8em] rounded-sm bg-border align-middle"

  return (
    <div
      aria-hidden="true"
      className="mb-3 grid grid-cols-[1fr_auto] items-center gap-8 rounded-xl border bg-card px-5 py-4"
    >
      <div>
        <div className="text-xs leading-normal">
          <Skeleton className={cn(bar, "w-28")} />
        </div>
        {/* Event names usually take two lines on phones */}
        <div className="my-1 text-sm leading-[1.4]">
          <div>
            <Skeleton className={cn(bar, "w-56 max-w-full")} />
          </div>
          <div className="md:hidden">
            <Skeleton className={cn(bar, "w-24")} />
          </div>
        </div>
        <div className="text-sm leading-normal">
          <Skeleton className={cn(bar, "w-72 max-w-full")} />
        </div>
      </div>
      <Skeleton className="h-9 w-16 rounded-full" />
    </div>
  )
}

// Stable empty list, so memos don't rerun while photos load
const NO_PHOTOS: Photo[] = []

const mapApiEventToPgEvent = (event: EventData): PgEvent => ({
  id: event.id,
  title: event.name,
  date: event.startDate || event.period,
  endDate: event.endDate || event.startDate,
  dateRange: event.period,
  location: `${event.city}, ${event.country}`,
  coverImage: event.coverImage,
  status: "upcoming",
  isRegistered: false,
  photosCount: event.photoCount || 0,
  publishedCount: 0,
  soldCount: 0,
  logo: event.logo || event.coverImage || assetUrl("images/events/default.png"),
  // EventData has no venue; bookings add the real one below
  venueName: "",
  disciplines: [event.discipline],
  city: event.city,
  assignedPhotographers: event.photographer ? [event.photographer] : [],
  applicationsWelcomed: event.status !== "disabled",
  canUploadPhotos: false,
})

const mapBackendEventToPgEvent = (
  event: ApiEvent,
  isRegistered: boolean
): PgEvent => ({
  ...mapApiEventToPgEvent(mapApiEventToEventData(event)),
  venueName: event.venue_name || "",
  isRegistered,
  status: isRegistered ? "open" : "upcoming",
  canUploadPhotos: isRegistered,
})

export function EventsList() {
  const { isAdmin } = useWorkspace()
  const { isLoaded: isAuthProfileLoaded, user, isPhotographer } = useAuth()
  const { isLoaded: isClerkLoaded, isSignedIn } = useClerkAuth()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const tabs = isAdmin ? ADMIN_TABS : PHOTOGRAPHER_TABS
  const [url, updateUrl] = useUrlParams({ tab: tabs[0].id as string })
  const view = (tabs.find(({ id }) => id === url.tab) ?? tabs[0]).id
  const search = useUrlSearch()

  // Bookings cancelled here stay listed, read-only, until the page is left
  const [cancelledEvents, setCancelledEvents] = useState<PgEvent[]>([])
  const [actionError, setActionError] = useState<string | null>(null)

  const [cancelBookingTarget, setCancelBookingTarget] =
    useState<PgEvent | null>(null)

  // Reminder shown after a booking. The event is kept after closing so the
  // name doesn't vanish during the close animation.
  const [reminderOpen, setReminderOpen] = useState(false)
  const [reminderEvent, setReminderEvent] = useState<PgEvent | null>(null)
  // Admin: add an Equipe show by link or id (older shows the sync doesn't see)
  const [importOpen, setImportOpen] = useState(false)

  const canLoadEvents = isClerkLoaded && !!isSignedIn && isAuthProfileLoaded
  const loadsPhotographerEvents = !isAdmin && canLoadEvents
  const isPhotographerApiEventView =
    !isAdmin && (view === "upcoming" || view === "previous")
  // "My events" is built from bookings and the photographer's own photos
  const eventsQuery = useQuery({
    ...eventsListQueryOptions(false),
    enabled: canLoadEvents && (isAdmin || isPhotographerApiEventView),
  })
  const bookingsQuery = useQuery({
    ...bookingsQueryOptions(),
    enabled: loadsPhotographerEvents && isPhotographer,
  })
  const photosQuery = useQuery({
    ...myPhotosQueryOptions(),
    enabled: loadsPhotographerEvents && isPhotographer,
  })
  const workspacePhotos = photosQuery.data ?? NO_PHOTOS
  // Events with the photographer's photos that they haven't booked
  const photoEvents = usePhotoEvents(workspacePhotos)
  const isLoadingUpcomingEvents =
    loadsPhotographerEvents &&
    (eventsQuery.isPending || (isPhotographer && bookingsQuery.isPending))
  const isLoadingAdminEvents =
    isAdmin && (!canLoadEvents || eventsQuery.isPending)
  // Load errors only when there is nothing to show (a failed refetch keeps the list)
  const upcomingEventsError =
    actionError ??
    (eventsQuery.data ? null : (eventsQuery.error?.message ?? null))

  useEffect(() => {
    if (bookingsQuery.error) {
      console.warn("Failed to load event bookings", bookingsQuery.error)
    }
  }, [bookingsQuery.error])

  const syncLocalPhotographerProfile = useCallback(async () => {
    if (!user || user.role === "admin") {
      return
    }

    await api.upsertMyPhotographer({
      slug: user.id,
      display_name: user.displayName || "Photographer",
      city: user.city || null,
      country: user.country || null,
      avatar_url: user.avatarUrl ?? null,
      phone: user.phone ?? null,
      is_available_to_hire: true,
    })
  }, [user])

  const bookEvent = useMutation({
    mutationFn: async (eventId: string) => {
      try {
        return await api.bookEvent(eventId)
      } catch (bookingError) {
        if (
          !(bookingError instanceof ApiError) ||
          bookingError.status !== 403
        ) {
          throw bookingError
        }

        await syncLocalPhotographerProfile()
        return api.bookEvent(eventId)
      }
    },
    onSuccess: (booked) => {
      setCancelledEvents((prev) => prev.filter((item) => item.id !== booked.id))
      queryClient.setQueryData<ApiEvent[]>(
        photographerKeys.bookings(),
        (prev) => [
          booked,
          ...(prev ?? []).filter((item) => item.id !== booked.id),
        ]
      )
    },
  })

  const cancelBooking = useMutation({
    mutationFn: (event: PgEvent) => api.cancelEventBooking(event.id),
    onSuccess: (_result, event) => {
      setCancelledEvents((prev) => [
        { ...event, isRegistered: false, canUploadPhotos: false },
        ...prev.filter((item) => item.id !== event.id),
      ])
      queryClient.setQueryData<ApiEvent[]>(
        photographerKeys.bookings(),
        (prev) => prev?.filter((item) => item.id !== event.id)
      )
    },
  })

  const bookingEventId = bookEvent.isPending
    ? bookEvent.variables
    : cancelBooking.isPending
      ? cancelBooking.variables.id
      : null

  // Filter Logic
  const bookedEvents = useMemo(
    () =>
      (bookingsQuery.data ?? []).map((event) =>
        mapBackendEventToPgEvent(event, true)
      ),
    [bookingsQuery.data]
  )
  const bookedEventIds = useMemo(
    () => new Set(bookedEvents.map((event) => event.id)),
    [bookedEvents]
  )
  const apiEvents = useMemo(
    () => (eventsQuery.data ?? []).map(mapApiEventToPgEvent),
    [eventsQuery.data]
  )
  const apiUpcomingEvents = useMemo(
    () =>
      apiEvents.map((event) =>
        bookedEventIds.has(event.id)
          ? { ...event, isRegistered: true, status: "open" as const }
          : event
      ),
    [apiEvents, bookedEventIds]
  )
  const workspaceEvents = useMemo(() => {
    if (isAdmin) return []
    const readOnlyCancelledEvents = cancelledEvents.filter(
      (event) => !bookedEventIds.has(event.id)
    )
    const listedIds = new Set([
      ...bookedEventIds,
      ...readOnlyCancelledEvents.map((event) => event.id),
    ])
    // Read-only: photos the photographer has here without a booking
    const photoEventsWithoutDupes = photoEvents.filter(
      (event) => !listedIds.has(event.id)
    )
    return [
      ...bookedEvents,
      ...readOnlyCancelledEvents,
      ...photoEventsWithoutDupes,
    ]
  }, [bookedEventIds, bookedEvents, cancelledEvents, isAdmin, photoEvents])

  const eventSource = isAdmin
    ? apiEvents
    : view === "upcoming" || view === "previous"
      ? apiUpcomingEvents
      : workspaceEvents

  // Event name; not the city, which falls back to "Sweden"
  const term = search.text.trim().toLowerCase()
  const filteredEvents = eventSource.filter(
    (e) => !term || e.title.toLowerCase().includes(term)
  )

  const myEvents = filteredEvents.filter(
    (e) => e.isRegistered || e.status === "open"
  )
  const latestPhotoUrlByEventId = useMemo(() => {
    const latestByEvent = new Map<string, { url: string; uploadedAt: number }>()

    workspacePhotos.forEach((photo) => {
      if (!photo.eventId || !photo.url) return

      const uploadTime = photo.uploadDate
        ? new Date(photo.uploadDate).getTime()
        : 0
      const uploadedAt = Number.isFinite(uploadTime) ? uploadTime : 0
      const current = latestByEvent.get(photo.eventId)

      if (!current || uploadedAt > current.uploadedAt) {
        latestByEvent.set(photo.eventId, {
          url: photo.url,
          uploadedAt,
        })
      }
    })

    return latestByEvent
  }, [workspacePhotos])
  const myEventsWithDisplayCovers = myEvents.map((event) => ({
    ...event,
    coverImage:
      event.coverImage || latestPhotoUrlByEventId.get(event.id)?.url || "",
  }))
  // Admin "Live": events with photos, i.e. what buyers see on the site
  const liveEvents = filteredEvents.filter((e) => (e.photosCount ?? 0) > 0)
  const pastEvents = filteredEvents
    .filter((e) => isPreviousEventDate(e.date, e.endDate))
    .sort((a, b) => getEventSortTime(b.date) - getEventSortTime(a.date))
  const upcomingEvents = filteredEvents.filter(
    (e) =>
      e.status === "upcoming" &&
      !e.isRegistered &&
      !isPreviousEventDate(e.date, e.endDate)
  )
  const previousEvents = filteredEvents
    .filter((e) => isPreviousEventDate(e.date, e.endDate))
    .sort((a, b) => getEventSortTime(b.date) - getEventSortTime(a.date))

  const handleBookEvent = async (event: PgEvent, e?: React.MouseEvent) => {
    e?.stopPropagation()
    try {
      await bookEvent.mutateAsync(event.id)
      setReminderEvent(event)
      setReminderOpen(true)
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Failed to book event"
      )
    }
  }

  // "Cancel booking" asks first (one click used to cancel right away)
  const requestCancelBooking = (event: PgEvent, e?: React.MouseEvent) => {
    e?.stopPropagation()
    setCancelBookingTarget(event)
  }

  const handleCancelBooking = async (event: PgEvent) => {
    try {
      await cancelBooking.mutateAsync(event)
      toast.add({ title: "Booking cancelled.", type: "success" })
      setCancelBookingTarget(null)
    } catch (error) {
      setCancelBookingTarget(null)
      setActionError(
        error instanceof Error ? error.message : "Failed to cancel booking"
      )
    }
  }

  const handleShowImported = (imported: ApiImportedEvent) => {
    toast.add({
      title: `${imported.created ? "Imported" : "Updated"} “${imported.name}”`,
      type: "success",
      actionProps: {
        children: "Open",
        onClick: () => handleNavigateToEvent(imported.id),
      },
    })
    // The lists are filtered and sorted on the server, so they are loaded again
    void queryClient.invalidateQueries({ queryKey: eventKeys.lists() })
  }

  /** Opens an event page; its way back is this list with its tab and search */
  const openEventPage = (path: string) => {
    search.flush()
    const from = window.location.pathname + window.location.search
    navigate(path, { state: { from } })
  }
  const handleNavigateToEvent = (eventId: string) =>
    openEventPage(`${isAdmin ? "/admin" : "/pg"}/events/${eventId}`)

  const handleOpenApiEvent = (event: PgEvent) => {
    if (isPhotographerApiEventView) {
      if (event.isRegistered) {
        handleNavigateToEvent(event.id)
        return
      }

      openEventPage(`/event/${event.id}`)
      return
    }

    if (isAdmin) {
      handleNavigateToEvent(event.id)
    }
  }

  const activeList = (() => {
    if (isAdmin) {
      if (view === "live") return liveEvents
      if (view === "past") return pastEvents
      return upcomingEvents
    }
    if (view === "upcoming") return upcomingEvents
    if (view === "previous") return previousEvents
    return myEvents
  })()
  const isLoadingEventRows =
    isLoadingAdminEvents ||
    (isPhotographerApiEventView && isLoadingUpcomingEvents)
  // Waits for both lists (bookings + photos): showing one first made cards jump
  // when the other arrived. isPending, so refetches keep the cards.
  const isPhotographerMyEventsLoading =
    !isAdmin &&
    view === "my" &&
    (!isClerkLoaded ||
      !isSignedIn ||
      !isAuthProfileLoaded ||
      (isPhotographer && (bookingsQuery.isPending || photosQuery.isPending)))

  const noMatches = (
    <NoMatches title="No events match your search" onClear={search.clear} />
  )

  const renderRowActions = (event: PgEvent, isApplied: boolean) => {
    if (isAdmin) {
      const photographer = event.assignedPhotographers?.[0]
      const showsApplications = view !== "past"
      // develop: the actions menu (edit, archive, delete) is hidden: no API for it yet
      // Phones: Photos above Open, so the row fits 375px
      return (
        <div className="flex items-center justify-end max-sm:flex-col max-sm:items-end max-sm:gap-2">
          <div className="flex flex-col items-start rounded-lg bg-muted px-3.5 py-1.5 text-muted-foreground">
            <span className="text-[0.65rem] leading-[1.2] font-semibold opacity-80">
              Photos
            </span>
            <span className="text-[0.8125rem] leading-[1.2] font-bold text-foreground">
              {event.photosCount ?? 0}
            </span>
          </div>

          {(showsApplications || photographer) && (
            <>
              <Separator
                orientation="vertical"
                className="mx-5 h-8 max-sm:hidden data-vertical:self-center"
              />
              <div className="flex shrink-0 items-center gap-3">
                {showsApplications && (
                  <ApplicationsTag
                    open={event.applicationsWelcomed !== false}
                  />
                )}
                {photographer && (
                  <img
                    src={photographer.avatar}
                    alt={photographer.name}
                    title={`Photographer: ${photographer.name}`}
                    className="size-7 rounded-full border-2 border-white object-cover shadow-[0_2px_4px_rgba(0,0,0,0.1)]"
                  />
                )}
              </div>
            </>
          )}
        </div>
      )
    }

    const chipButton = "font-medium"

    if (view === "previous" && isApplied) {
      return (
        <Button
          variant="outline"
          size="sm"
          className={chipButton}
          onClick={(e) => {
            e.stopPropagation()
            handleNavigateToEvent(event.id)
          }}
        >
          Manage uploads
        </Button>
      )
    }

    if (isApplied) {
      return (
        <Button
          variant="outline"
          size="sm"
          className={cn(
            chipButton,
            "hover:border-destructive/25 hover:bg-destructive/8 hover:text-destructive"
          )}
          onClick={(e) => requestCancelBooking(event, e)}
        >
          {bookingEventId === event.id ? "Cancelling..." : "Cancel booking"}
        </Button>
      )
    }

    if (event.applicationsWelcomed === false) {
      return <ApplicationsTag open={false} />
    }

    return (
      <Button
        variant="outline"
        size="sm"
        className={chipButton}
        onClick={(e) => handleBookEvent(event, e)}
      >
        {bookingEventId === event.id ? "Booking..." : "Book"}
      </Button>
    )
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      <header className="mb-6 border-b bg-card">
        <TitleHeader
          variant="workspace"
          title="Events"
          className="border-b-0 pb-5"
          rightContent={
            isAdmin ? (
              <Button
                variant="outline"
                size="md"
                onClick={() => setImportOpen(true)}
              >
                <Download />
                Import from Equipe
              </Button>
            ) : (
              <Link
                to="/clock"
                className={cn(
                  buttonVariants({ variant: "outline", size: "md" })
                )}
              >
                <Clock />
                Camera clock
              </Link>
            )
          }
        />
        {/* The underline covers the header's border */}
        <div className="container -mb-px">
          <PageTabs
            className="border-b-0"
            tabs={tabs}
            activeTab={view}
            onChange={(next) => {
              updateUrl({ tab: next })
              setActionError(null)
            }}
          />
        </div>
      </header>

      <div className="container">
        {/* develop: Country / County filters hidden; events have no county data yet */}
        <FilterBar
          search={
            <SearchInput
              value={search.text}
              onChange={search.setText}
              placeholder="Search events"
            />
          }
          count={
            isLoadingEventRows || isPhotographerMyEventsLoading
              ? undefined
              : plural(activeList.length, "event")
          }
          onClear={search.text ? search.clear : undefined}
        />
      </div>

      {isAdmin || isPhotographerApiEventView ? (
        <div aria-busy={isLoadingEventRows || undefined} className="container">
          {isLoadingEventRows ? (
            <>
              <span className="sr-only">Loading events…</span>
              {Array.from({ length: 6 }).map((_, index) => (
                <EventRowSkeleton key={index} />
              ))}
            </>
          ) : (isAdmin || isPhotographerApiEventView) && upcomingEventsError ? (
            <EmptyState
              icon={<AlertCircle />}
              title="Could not load events"
              description={upcomingEventsError}
            />
          ) : activeList.length === 0 && term ? (
            noMatches
          ) : activeList.length === 0 ? (
            <EmptyState
              icon={<CalendarX2 />}
              title="No events available – yet"
            />
          ) : (
            activeList.map((event) => {
              const isApplied = !isAdmin && event.isRegistered === true
              return (
                <div
                  key={event.id}
                  role="link"
                  tabIndex={0}
                  onClick={() => handleOpenApiEvent(event)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && e.target === e.currentTarget)
                      handleOpenApiEvent(event)
                  }}
                  className={cn(
                    "mb-3 grid cursor-pointer items-center gap-8 rounded-xl border bg-card px-5 py-4 transition-all duration-200 outline-none hover:-translate-y-px hover:border-[#d1d1d1] hover:shadow-[0_4px_12px_rgba(0,0,0,0.04)] focus-visible:ring-4 focus-visible:ring-ring/12",
                    isPhotographerApiEventView
                      ? "grid-cols-[1fr_auto]"
                      : "grid-cols-[56px_1fr_auto] max-sm:gap-4",
                    isApplied && "bg-muted"
                  )}
                >
                  {!isPhotographerApiEventView && (
                    <div className="flex size-12 items-center justify-center overflow-hidden rounded-lg border border-muted bg-card">
                      <img
                        src={event.logo}
                        alt={event.title}
                        className="max-h-[80%] max-w-[80%] object-contain"
                      />
                    </div>
                  )}
                  <div className="min-w-0 wrap-break-word">
                    <div className="text-xs leading-normal font-medium tracking-[0.5px] text-[#888] uppercase">
                      {event.dateRange}
                    </div>
                    <h3 className="my-1 text-sm leading-[1.4] font-bold text-foreground">
                      {event.title}
                    </h3>
                    <div className="flex items-center gap-1.5 text-sm leading-normal text-muted-foreground">
                      <span>{event.city}</span>
                      {event.venueName && (
                        <>
                          <span className="opacity-30">•</span>
                          <span>{event.venueName}</span>
                        </>
                      )}
                      {event.disciplines && (
                        <>
                          <span className="opacity-30">•</span>
                          <span>{event.disciplines.join(", ")}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {renderRowActions(event, isApplied)}
                  </div>
                </div>
              )
            })
          )}
        </div>
      ) : (
        <div
          aria-busy={isPhotographerMyEventsLoading || undefined}
          className="container grid grid-cols-3 gap-6 pt-4 max-lg:grid-cols-2 max-lg:gap-5 max-sm:grid-cols-1 max-sm:gap-4"
        >
          {isPhotographerMyEventsLoading ? (
            <>
              <span className="sr-only">Loading your events…</span>
              {Array.from({ length: 6 }).map((_, index) => (
                <PgEventCardSkeleton key={index} hideLogo />
              ))}
            </>
          ) : myEvents.length === 0 && term ? (
            noMatches
          ) : myEvents.length === 0 ? (
            <EmptyState
              icon={<CalendarPlus />}
              title="No events yet"
              description="Events you've joined or been assigned to will appear here."
            />
          ) : (
            myEventsWithDisplayCovers.map((event) => (
              <PgEventCard
                key={event.id}
                event={event}
                onCancelBooking={
                  event.canUploadPhotos !== false &&
                  bookedEventIds.has(event.id)
                    ? requestCancelBooking
                    : undefined
                }
                hideLogo={!isAdmin && view === "my"}
                onOpen={handleNavigateToEvent}
              />
            ))
          )}
        </div>
      )}

      <ConfirmDialog
        open={!!cancelBookingTarget}
        onCancel={() => setCancelBookingTarget(null)}
        onConfirm={() => {
          if (cancelBookingTarget) void handleCancelBooking(cancelBookingTarget)
        }}
        busy={
          !!cancelBookingTarget && bookingEventId === cancelBookingTarget.id
        }
        title="Cancel booking?"
        description={
          <>
            You will no longer be booked for{" "}
            <strong>{cancelBookingTarget?.title}</strong>. You can book it again
            later if bookings are still open.
          </>
        }
        confirmLabel="Cancel booking"
        cancelLabel="Keep booking"
      />

      {isAdmin && (
        <ImportEquipeShowDialog
          open={importOpen}
          onOpenChange={setImportOpen}
          onImported={handleShowImported}
        />
      )}

      <BookingReminderDialog
        open={reminderOpen}
        onClose={() => setReminderOpen(false)}
        eventName={reminderEvent?.title}
      />
    </div>
  )
}

// One icon per point. The first three are agreed wording: don't change them
const BOOKING_REMINDER_POINTS = [
  {
    icon: Mail,
    text: "Please contact the event organizer directly to confirm that you are permitted to attend and photograph the competition before travelling to the venue.",
  },
  {
    icon: User,
    text: "Any accreditation requests or other communication with the organizer must be made under your own name, not on behalf of Gallopics. Accreditation is personal and cannot be transferred to or used by other photographers.",
  },
  {
    icon: ShieldCheck,
    text: "Gallopics cannot guarantee that photography is permitted at every event, so please make sure you have received the organizer's approval in advance.",
  },
  {
    icon: Clock,
    text: "Set your camera clock before the show.",
    link: { to: "/clock", label: "Open camera clock →" },
  },
]

// Shown after a booking: success first ("You're booked!" + event name, which
// replaces the old "Event booked." toast), then the reminder in a tinted box.
// One button, no close on outside click. On phones DialogContent is a bottom
// sheet: the body scrolls and the footer with "Got it" stays visible.
function BookingReminderDialog({
  open,
  onClose,
  eventName,
}: {
  open: boolean
  onClose: () => void
  eventName?: string
}) {
  const gotItRef = useRef<HTMLButtonElement>(null)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose()
      }}
      // Must be acknowledged: a stray tap outside shouldn't hide it. Esc still closes.
      disablePointerDismissal
    >
      <DialogContent
        showCloseButton={false}
        // Not the clock link, which would be the first focusable element
        initialFocus={gotItRef}
        className="sm:max-w-110"
      >
        <DialogBody className="flex flex-col gap-5">
          <div className="flex items-center gap-3.5">
            {/* Green darkened 30% so the check reads well on the pale circle */}
            <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-success/12 text-[color-mix(in_oklab,var(--success),var(--foreground)_30%)]">
              <Check className="size-6" strokeWidth={2.25} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[1.0625rem] leading-snug font-bold text-foreground">
                You're booked!
              </p>
              {eventName && (
                <p className="mt-0.5 text-[0.8125rem] leading-snug wrap-break-word text-muted-foreground">
                  {eventName}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-3.5 rounded-2xl bg-primary/5 p-4 pb-4.5">
            <DialogTitle className="text-[0.9375rem] font-bold">
              A quick reminder before you head to the show!
            </DialogTitle>
            <DialogDescription
              render={<div />}
              className="flex flex-col gap-3.5 leading-normal text-foreground/75"
            >
              {BOOKING_REMINDER_POINTS.map(({ icon: Icon, text, link }) => (
                <p key={text} className="flex items-start gap-3">
                  <Icon
                    className="mt-0.5 size-4.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>
                    {text}
                    {link && (
                      <>
                        {" "}
                        <Link
                          to={link.to}
                          // New tab: the reminder stays open
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-primary underline-offset-4 hover:underline"
                        >
                          {link.label}
                        </Link>
                      </>
                    )}
                  </span>
                </p>
              ))}
            </DialogDescription>
          </div>
        </DialogBody>
        <DialogFooter>
          <DialogClose ref={gotItRef} render={<Button />}>
            Got it
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
