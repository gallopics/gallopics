import { useCallback, useMemo } from "react"
import { Link, useLocation, useNavigate, useParams } from "react-router"
import {
  useInfiniteQuery,
  useQuery,
  type InfiniteData,
} from "@tanstack/react-query"
import {
  CalendarDays,
  CircleAlert,
  Clock,
  ImageOff,
  MapPin,
} from "lucide-react"

import { ALL_CLASSES, getClassOptions } from "@/lib/classOptions"
import { formatDate, toDate } from "@/lib/dates"
import { plural } from "@/lib/plural"
import { cn } from "@/lib/utils"
import { useUrlParams, useUrlSearch } from "@/hooks/useUrlParams"
import { useWorkspaceEvents } from "@/hooks/useWorkspaceData"
import { useAuth } from "@/context/AuthContext"
import {
  ApiError,
  type ApiPhoto,
  type PaginatedResponse,
} from "@/data/apiClient"
import {
  buildApiEventDetail,
  mapApiPhotoToPhoto,
  mapApiScheduleToDailySchedule,
} from "@/data/eventsApi"
import {
  eventGallerySummaryQueryOptions,
  eventPhotoPagesQueryOptions,
  eventQueryOptions,
  eventScheduleQueryOptions,
} from "@/data/queries/events"
import type { ClassSection, EventData, EventDetail, Photo } from "@/types"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Spinner } from "@/components/ui/spinner"
import { Breadcrumbs, BreadcrumbsSkeleton } from "@/components/Breadcrumbs"
import { DotList } from "@/components/DotList"
import { EmptyState } from "@/components/EmptyState"
import { FilterBar, FilterDropdown, NoMatches } from "@/components/FilterBar"
import { Footer } from "@/components/Footer"
import { Header } from "@/components/Header"
import { ActionCluster, ActionSeparator } from "@/components/HeaderActions"
import { InfoChip } from "@/components/InfoChip"
import { PageState } from "@/components/PageState"
import { PageTabs } from "@/components/PageTabs"
import { PhotoCard, PhotoCardSkeleton } from "@/components/PhotoCard"
import { RetryNote } from "@/components/RetryNote"
import { ScopedSearchBar } from "@/components/ScopedSearchBar"
import { TitleHeader } from "@/components/TitleHeader"

// develop: plain grid instead of masonry (Safari fix)
const photoGridClass =
  "grid w-full grid-cols-[repeat(auto-fill,minmax(220px,300px))] items-start justify-center gap-4 pb-8"

const URL_DEFAULTS = { tab: "uploads", class: ALL_CLASSES }

export function EventProfile() {
  const { eventId } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { isPhotographer } = useAuth()
  const workspaceEvents = useWorkspaceEvents()
  const fromPath =
    typeof location.state === "object" &&
    location.state !== null &&
    "from" in location.state &&
    typeof location.state.from === "string"
      ? location.state.from
      : "/"
  const workspaceEvent = eventId
    ? workspaceEvents.find((event) => event.id === eventId)
    : undefined
  const canManagePhotos = isPhotographer && workspaceEvent?.isRegistered
  const navigateBackToEvents = () => {
    navigate(fromPath)
  }

  const eventQuery = useQuery({
    ...eventQueryOptions(eventId ?? ""),
    enabled: !!eventId,
  })
  const apiEvent = eventQuery.data
  // Optional: without a schedule there is no Classes tab
  const scheduleQuery = useQuery({
    ...eventScheduleQueryOptions(apiEvent?.id ?? ""),
    enabled: !!apiEvent,
  })
  const eventDetail = useMemo<EventDetail | null>(
    () =>
      apiEvent
        ? buildApiEventDetail(
            apiEvent,
            scheduleQuery.data &&
              mapApiScheduleToDailySchedule(scheduleQuery.data)
          )
        : null,
    [apiEvent, scheduleQuery.data]
  )
  const isLoadingEvent =
    !!eventId &&
    (eventQuery.isPending || (!!eventQuery.data && scheduleQuery.isPending))
  // 422: the ID isn't a valid event ID at all (e.g. an old mock link)
  const isEventNotFound =
    eventQuery.error instanceof ApiError &&
    (eventQuery.error.status === 404 || eventQuery.error.status === 422)

  const [{ tab, class: eventClass }, updateUrl] = useUrlParams(URL_DEFAULTS)
  const search = useUrlSearch()
  // The photo page's link back here: same filters, same way back to the events
  const eventReturnState = useMemo(
    () => ({ from: fromPath, eventSearch: location.search }),
    [fromPath, location.search]
  )

  const toPublicPhotos = useCallback(
    (apiPhotos: ApiPhoto[]) => {
      if (!eventDetail) return []
      const eventForPhotos: EventData = {
        id: eventDetail.meetingId,
        name: eventDetail.meeting.name,
        coverImage: eventDetail.meeting.coverImage,
        period: `${eventDetail.meeting.period.startDate} – ${eventDetail.meeting.period.endDate}`,
        startDate: eventDetail.meeting.period.startDate,
        endDate: eventDetail.meeting.period.endDate,
        flag: eventDetail.meeting.country.code === "SE" ? "🇸🇪" : "",
        city: eventDetail.meeting.city,
        discipline: eventDetail.meeting.disciplines[0] || "Equestrian",
        country: eventDetail.meeting.country.name,
        photoCount: eventDetail.meeting.photoCount,
        logo: eventDetail.meeting.logo,
        photographer: eventDetail.meeting.photographer || null,
        status: "active",
      }
      return apiPhotos.map((photo) => mapApiPhotoToPhoto(photo, eventForPhotos))
    },
    [eventDetail]
  )
  const photoFilters = useMemo(
    () => ({
      className: eventClass || undefined,
      q: search.query || undefined,
    }),
    [eventClass, search.query]
  )

  const selectPublicPhotos = useCallback(
    (data: InfiniteData<PaginatedResponse<ApiPhoto>>) => ({
      photos: toPublicPhotos(data.pages.flatMap((page) => page.items)),
      // Every photo that matches the filters, not just the loaded ones
      total: data.pages[0].total,
    }),
    [toPublicPhotos]
  )
  const publicPhotosQuery = useInfiniteQuery({
    ...eventPhotoPagesQueryOptions(eventDetail?.meetingId ?? "", photoFilters),
    enabled: !!eventDetail,
    select: selectPublicPhotos,
  })
  const publicPhotos = publicPhotosQuery.data
  const loading = !!eventDetail && publicPhotosQuery.isPending
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } =
    publicPhotosQuery
  const loadMorePhotos = useCallback(() => {
    // A refetch that started since the last render keeps running
    void fetchNextPage({ cancelRefetch: false })
  }, [fetchNextPage])

  // Totals and filter options for the whole event, not just the loaded photos
  const summaryQuery = useQuery({
    ...eventGallerySummaryQueryOptions(eventDetail?.meetingId ?? ""),
    enabled: !!eventDetail,
  })
  const summary = summaryQuery.data

  const hasFilters = eventClass !== ALL_CLASSES || search.text !== ""
  const clearFilters = () => {
    search.clear()
    updateUrl({ class: ALL_CLASSES })
  }

  const allEventClasses = useMemo(() => {
    if (!eventDetail) return []
    const classes: ClassSection[] = []
    eventDetail.schedule.forEach((day) =>
      day.arenas.forEach((arena) =>
        arena.competitions.forEach((comp) => classes.push(comp))
      )
    )
    return classes
  }, [eventDetail])

  const classesByDay = useMemo(() => {
    if (!eventDetail) return []

    return eventDetail.schedule.map((day) => ({
      date: day.date,
      classes: day.arenas.flatMap((arena) =>
        arena.competitions.map((competition) => ({
          ...competition,
          arenaName: arena.name,
        }))
      ),
    }))
  }, [eventDetail])

  const classOptions = useMemo(
    () => getClassOptions(summary?.classes ?? [], eventClass),
    [eventClass, summary]
  )
  // Hidden once it's clear that there is no class to pick
  const showClassFilter = !summary || classOptions.length > 1

  const combinedOptions = useMemo(
    () => [
      ...(summary?.riders ?? []).map(({ name, partner }) => ({
        label: name,
        value: name,
        type: "rider" as const,
        subtitle: partner ?? undefined,
      })),
      ...(summary?.horses ?? []).map(({ name, partner }) => ({
        label: name,
        value: name,
        type: "horse" as const,
        subtitle: partner ?? undefined,
      })),
    ],
    [summary]
  )

  if (isLoadingEvent) return <EventProfileSkeleton />

  if (!eventDetail)
    return (
      <PageState
        title={
          isEventNotFound ? "Event not found" : "Event could not be loaded"
        }
        description={
          isEventNotFound
            ? "The event you're looking for isn't available."
            : "We couldn't load this event. Please try again."
        }
        onRetry={
          isEventNotFound
            ? undefined
            : () => {
                void eventQuery.refetch()
              }
        }
        retrying={eventQuery.isFetching}
      />
    )

  const { meeting } = eventDetail
  const hasClasses = allEventClasses.length > 0
  const activeTab = hasClasses && tab === "classes" ? "classes" : "uploads"

  // Event dates are calendar days ("2026-10-11"), compared with today's date
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const eventStart = toDate(meeting.period.startDate)
  const eventEnd = toDate(meeting.period.endDate)
  const isLive =
    !!eventStart && !!eventEnd && today >= eventStart && today <= eventEnd

  const formatShort = (date: string, withYear = false) =>
    formatDate(date, { year: withYear ? "numeric" : undefined })

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <Breadcrumbs
        items={[
          { label: "Events", onClick: navigateBackToEvents },
          { label: meeting.name, active: true },
        ]}
      />

      <TitleHeader
        title={meeting.name}
        avatar={meeting.logo || undefined}
        avatarShape="square"
        avatarMobileRow
        topSubtitle={`${formatShort(meeting.period.startDate)} - ${formatShort(meeting.period.endDate, true)}`}
        subtitle={
          <DotList stackOnMobile className="text-base">
            {isLive && (
              <Badge className="h-auto rounded-sm bg-[#FF0000] px-2 py-0.5 text-[10px] leading-none font-bold tracking-wide text-white uppercase">
                Live
              </Badge>
            )}
            <>
              {meeting.country.code === "SE" && <span>🇸🇪</span>}
              <span>{meeting.city}</span>
            </>
            {meeting.venueName}
            {meeting.disciplines.join(", ")}
          </DotList>
        }
        stats={
          summary ? (
            <DotList className="text-[0.8125rem]">
              <>{plural(summary.riders.length, "rider")}</>
              <>{plural(summary.horses.length, "horse")}</>
              <>{plural(summary.total, "photo")}</>
            </DotList>
          ) : (
            // Without counts (an error) the line stays empty
            summaryQuery.isPending && (
              <div className="text-[0.8125rem]">
                <span className="sr-only">Loading counts…</span>
                <Skeleton
                  aria-hidden="true"
                  className="inline-block h-[0.8em] w-44 rounded-sm bg-border align-middle"
                />
              </div>
            )
          )
        }
        rightContent={
          <div className="flex flex-wrap items-center gap-3">
            {canManagePhotos && (
              <Link
                to={`/pg/events/${meeting.id}`}
                className={cn(buttonVariants({ variant: "outline" }))}
              >
                Manage my photos
              </Link>
            )}
            <ActionCluster>
              {meeting.photographer && (
                <>
                  <InfoChip
                    label="Photographer"
                    name={meeting.photographer.name}
                    variant="photographer"
                    avatarUrl={meeting.photographer.avatar || undefined}
                    href={`/photographer/${meeting.photographer.id}?from=event&eventId=${eventId}`}
                  />
                  <ActionSeparator />
                </>
              )}
              {/* develop: share button hidden */}
            </ActionCluster>
          </div>
        }
      />

      <section className="min-h-100 pt-6 pb-16">
        <div className="container">
          <PageTabs
            tabs={[
              { id: "uploads", label: "Uploads" },
              ...(hasClasses
                ? [{ id: "classes" as const, label: "Classes" }]
                : []),
            ]}
            activeTab={activeTab}
            onChange={(next) => updateUrl({ tab: next })}
          />

          {activeTab === "uploads" ? (
            <div className="pt-6">
              <FilterBar
                search={
                  <ScopedSearchBar
                    placeholder="Search riders or horses"
                    options={combinedOptions}
                    value={search.text}
                    onChange={search.setText}
                  />
                }
                filters={
                  showClassFilter && (
                    <FilterDropdown
                      label="Class"
                      value={eventClass}
                      defaultValue={ALL_CLASSES}
                      options={classOptions}
                      onChange={(next) => updateUrl({ class: next })}
                    />
                  )
                }
                count={publicPhotos && plural(publicPhotos.total, "photo")}
                onClear={hasFilters ? clearFilters : undefined}
                actions={
                  summaryQuery.isError && (
                    <span className="text-[0.8125rem] text-muted-foreground">
                      <RetryNote
                        message="Filters didn't load."
                        onRetry={() => void summaryQuery.refetch()}
                      />
                    </span>
                  )
                }
              />

              {loading ? (
                <div aria-busy="true" className={photoGridClass}>
                  <span className="sr-only">Loading photos…</span>
                  {Array.from({ length: 12 }).map((_, index) => (
                    <PhotoCardSkeleton key={`event-skeleton-${index}`} />
                  ))}
                </div>
              ) : !publicPhotos ? (
                <EmptyState
                  icon={<CircleAlert />}
                  title="Photos couldn't be loaded"
                >
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-4"
                    disabled={isFetching}
                    onClick={() => void publicPhotosQuery.refetch()}
                  >
                    Try again
                  </Button>
                </EmptyState>
              ) : publicPhotos.photos.length === 0 ? (
                hasFilters ? (
                  <NoMatches
                    title="No photos match your filters"
                    onClear={clearFilters}
                  />
                ) : (
                  <EmptyState icon={<ImageOff />} title="No photos yet" />
                )
              ) : (
                <EventPhotoGrid
                  photos={publicPhotos.photos}
                  eventId={meeting.id}
                  eventReturnState={eventReturnState}
                  // Only between fetches: see observeEnd in EventPhotoGrid
                  canLoadMore={
                    hasNextPage && !isFetching && !isFetchNextPageError
                  }
                  isLoadingMore={publicPhotosQuery.isFetchingNextPage}
                  loadMoreFailed={isFetchNextPageError}
                  onLoadMore={loadMorePhotos}
                />
              )}
            </div>
          ) : (
            <div className="mb-8 pt-6">
              <div className="mb-4">
                <h2 className="text-xl leading-[1.2] font-semibold text-foreground">
                  Classes
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {plural(allEventClasses.length, "class", "classes")} scheduled
                  for this event
                </p>
              </div>

              <div className="grid gap-3.5">
                {classesByDay.map((day) => (
                  <div
                    key={day.date}
                    className="grid grid-cols-[160px_minmax(0,1fr)] items-start gap-4 border-t py-4 last:border-b max-[900px]:grid-cols-1 max-[900px]:gap-2.5"
                  >
                    <div className="inline-flex min-h-9.5 items-center gap-2 text-sm font-semibold text-foreground">
                      <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
                      <span>
                        {new Date(`${day.date}T00:00:00`).toLocaleDateString(
                          "en-GB",
                          { weekday: "short", day: "numeric", month: "short" }
                        )}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 max-[900px]:grid-cols-1">
                      {day.classes.map((competition) => (
                        <button
                          key={competition.classSectionId}
                          type="button"
                          onClick={() =>
                            updateUrl({
                              class: competition.name,
                              tab: "uploads",
                            })
                          }
                          className={cn(
                            "grid min-h-11.5 w-full cursor-pointer grid-cols-[72px_minmax(0,1fr)_minmax(120px,auto)] items-center gap-3 rounded-lg border bg-card px-3 py-2.5 text-left text-foreground transition-[border-color,background-color,box-shadow] duration-150 hover:border-primary/30 hover:bg-primary/8 max-[900px]:grid-cols-[66px_minmax(0,1fr)]",
                            eventClass === competition.name &&
                              "border-primary/30 bg-primary/8 shadow-[inset_0_0_0_1px_var(--primary)]"
                          )}
                        >
                          <span className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap text-muted-foreground">
                            <Clock className="size-3.5 shrink-0" />
                            {competition.startTime}
                          </span>
                          <span className="min-w-0 truncate text-sm leading-[1.35] font-medium">
                            {competition.name}
                          </span>
                          <span className="inline-flex min-w-0 items-center gap-1.5 overflow-hidden text-xs text-ellipsis whitespace-nowrap text-muted-foreground max-[900px]:col-start-2">
                            <MapPin className="size-3.5 shrink-0" />
                            {competition.arenaName}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <Footer minimal />
    </div>
  )
}

/** The loaded photos: the next page loads as the end of the grid comes near */
function EventPhotoGrid({
  photos,
  eventId,
  eventReturnState,
  canLoadMore,
  isLoadingMore,
  loadMoreFailed,
  onLoadMore,
}: {
  photos: Photo[]
  eventId: string
  eventReturnState: { from: string; eventSearch: string }
  canLoadMore: boolean
  isLoadingMore: boolean
  loadMoreFailed: boolean
  onLoadMore: () => void
}) {
  // The marker mounts again after every page, with a new observer: it
  // reports at once if the end is still near (tall screens)
  const observeEnd = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return
      const observer = new IntersectionObserver(
        ([entry]) => {
          if (entry?.isIntersecting) onLoadMore()
        },
        { rootMargin: "0px 0px 1500px" }
      )
      observer.observe(node)
      return () => observer.disconnect()
    },
    [onLoadMore]
  )

  return (
    <>
      <div className={photoGridClass}>
        {photos.map((photo) => (
          <PhotoCard
            key={photo.id}
            photo={photo}
            showShareActions={false}
            href={`/photo/${photo.id}?from=epro&eventId=${eventId}`}
            linkState={{ photo, eventReturnState }}
          />
        ))}
      </div>
      {canLoadMore && <div ref={observeEnd} aria-hidden="true" />}
      {isLoadingMore && (
        <div className="flex justify-center pb-8 text-muted-foreground">
          <Spinner className="size-5" />
        </div>
      )}
      {loadMoreFailed && (
        <div className="flex justify-center pb-8 text-[0.8125rem] text-muted-foreground">
          <RetryNote message="Some photos didn't load." onRetry={onLoadMore} />
        </div>
      )}
    </>
  )
}

/** First load: the page layout with placeholders for the header, filters and photos */
function EventProfileSkeleton() {
  // Bars sit inline in text lines, so each line keeps its real height
  const bar = "inline-block h-[0.8em] rounded-sm bg-border align-middle"

  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <div aria-busy="true">
        <BreadcrumbsSkeleton />

        <TitleHeader
          title={
            <>
              <span className="sr-only">Loading event…</span>
              <Skeleton
                aria-hidden="true"
                className={cn(bar, "w-80 max-w-full")}
              />
            </>
          }
          topSubtitle={
            <Skeleton aria-hidden="true" className={cn(bar, "w-28")} />
          }
          subtitle={
            // Like the DotList: one row, stacked on mobile
            <div
              aria-hidden="true"
              className="flex flex-wrap gap-x-4 text-base leading-[1.15] max-md:flex-col max-md:gap-1.5"
            >
              <div>
                <Skeleton className={cn(bar, "w-24")} />
              </div>
              <div>
                <Skeleton className={cn(bar, "w-20")} />
              </div>
            </div>
          }
          stats={
            <div aria-hidden="true" className="text-[0.8125rem]">
              <Skeleton className={cn(bar, "w-44")} />
            </div>
          }
          // The real header always has an (often empty) action row
          rightContent={<ActionCluster>{null}</ActionCluster>}
        />

        <section className="min-h-100 pt-6 pb-16">
          <div aria-hidden="true" className="container">
            {/* Uploads / Classes tabs */}
            <div className="flex h-12 items-center gap-7 border-b px-1 text-[0.9375rem] max-md:gap-5">
              <Skeleton className={cn(bar, "w-14")} />
              <Skeleton className={cn(bar, "w-14")} />
            </div>

            <div className="pt-6">
              <FilterBar
                search={
                  <Skeleton className="h-10 w-full rounded-full bg-border max-md:h-11" />
                }
                filters={
                  <Skeleton className="h-10 w-32 rounded-full bg-border max-md:h-11" />
                }
              />
            </div>

            <div className={photoGridClass}>
              {Array.from({ length: 12 }).map((_, index) => (
                <PhotoCardSkeleton key={index} />
              ))}
            </div>
          </div>
        </section>
      </div>

      <Footer />
    </div>
  )
}
