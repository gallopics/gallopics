import { useMemo, useState } from "react"
import { useLocation, useNavigate, useParams } from "react-router"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  AlertCircle,
  ArrowLeft,
  ImageMinus,
  ImageOff,
  ImageUp,
  Info,
  MoreHorizontal,
} from "lucide-react"

import { notify } from "@/lib/notify"
import { matchesPhotoSearch } from "@/lib/photoSearch"
import { plural } from "@/lib/plural"
import { useUrlParams, useUrlSearch } from "@/hooks/useUrlParams"
import { api, ApiError } from "@/data/apiClient"
import { mapApiEventToEventData, mapApiPhotoToPhoto } from "@/data/eventsApi"
import {
  eventAllPhotosQueryOptions,
  eventKeys,
  eventQueryOptions,
} from "@/data/queries/events"
import { pgEventQueryOptions } from "@/data/queries/photographer"
import type { Photo } from "@/types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState } from "@/components/EmptyState"
import { FilterBar, FilterDropdown, NoMatches } from "@/components/FilterBar"
import { ActionCluster } from "@/components/HeaderActions"
import {
  GlassButton,
  PhotoCard,
  PhotoCardSkeleton,
} from "@/components/PhotoCard"
import { PhotoPreviewDialog } from "@/components/PhotoPreviewDialog"
import { SearchInput } from "@/components/SearchInput"
import { TitleHeader } from "@/components/TitleHeader"
import { EventDetailsDialog } from "@/pages/pg/components/EventDetailsDialog"

const ALL_PHOTOGRAPHERS = ""
const FILTER_DEFAULTS = { photographer: ALL_PHOTOGRAPHERS }

const photoGridClass =
  "grid w-full grid-cols-[repeat(auto-fill,minmax(220px,280px))] justify-center gap-4 pb-8"

/**
 * An event as admins see it: every public photo of every photographer, read
 * only except for choosing the event's cover photo. Photographers manage
 * their own photos on the studio's event page.
 */
export function AdminEventDetail() {
  const { eventId = "" } = useParams<{ eventId: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from

  const [{ photographer }, updateFilters] = useUrlParams(FILTER_DEFAULTS)
  const search = useUrlSearch()
  const [previewPhoto, setPreviewPhoto] = useState<Photo | null>(null)
  const [showInfoModal, setShowInfoModal] = useState(false)

  const eventQuery = useQuery({
    ...pgEventQueryOptions(eventId),
    enabled: !!eventId,
  })
  const event = eventQuery.data
  // The same cached event, raw: the photos are mapped with its public fields
  const { data: apiEvent } = useQuery({
    ...eventQueryOptions(eventId),
    enabled: !!eventId,
  })
  const photosQuery = useQuery({
    ...eventAllPhotosQueryOptions(eventId),
    enabled: !!event,
  })

  const coverPhotoId = apiEvent?.cover_photo_id ?? null
  const saveCover = useMutation({
    mutationFn: (photoId: string | null) => api.setEventCover(eventId, photoId),
    onSuccess: (updated, photoId) => {
      // The event page (and this page) read the detail; the home page cards the lists
      queryClient.setQueryData(eventKeys.detail(eventId), updated)
      notify(photoId ? "Cover photo set" : "Cover photo removed", "success")
      return queryClient.invalidateQueries({ queryKey: eventKeys.lists() })
    },
    onError: (err) =>
      notify(
        err instanceof Error ? err.message : "Could not change the cover photo",
        "error"
      ),
  })

  const photos = useMemo(() => {
    if (!apiEvent || !photosQuery.data) return []
    const eventData = mapApiEventToEventData(apiEvent)
    return photosQuery.data.map((photo) => mapApiPhotoToPhoto(photo, eventData))
  }, [apiEvent, photosQuery.data])

  // By ID: two photographers can have the same name
  const photographerOptions = useMemo(() => {
    const byId = new Map<string, { label: string; count: number }>()
    photos.forEach(({ photographerId, photographer: name }) => {
      if (!photographerId || !name) return
      const option = byId.get(photographerId)
      if (option) option.count += 1
      else byId.set(photographerId, { label: name, count: 1 })
    })
    return [
      { label: "All photographers", value: ALL_PHOTOGRAPHERS },
      ...Array.from(byId, ([value, option]) => ({ value, ...option })).sort(
        (a, b) => a.label.localeCompare(b.label)
      ),
    ]
  }, [photos])

  const term = search.text.trim().toLowerCase()
  const visiblePhotos = photos.filter(
    (photo) =>
      (photographer === ALL_PHOTOGRAPHERS ||
        photo.photographerId === photographer) &&
      (!term || matchesPhotoSearch(photo, term))
  )
  const hasFilters = photographer !== ALL_PHOTOGRAPHERS || search.text !== ""
  const clearFilters = () => {
    search.clear()
    updateFilters(FILTER_DEFAULTS)
  }

  const goBack = () => navigate(from ?? "/admin/events")

  if (eventQuery.isPending) return <AdminEventDetailSkeleton />

  if (!event) {
    const isNotFound =
      eventQuery.error instanceof ApiError &&
      (eventQuery.error.status === 404 || eventQuery.error.status === 422)
    return (
      <EmptyState
        icon={<AlertCircle />}
        title={isNotFound ? "Event not found" : "Event could not be loaded"}
        description={isNotFound ? undefined : eventQuery.error?.message}
      >
        <Button variant="outline" onClick={goBack}>
          Back to events
        </Button>
      </EmptyState>
    )
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      <TitleHeader
        compact
        variant="workspace"
        title={
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon-sm"
              className="size-6.5"
              onClick={goBack}
              title="Back to events"
              aria-label="Back to events"
            >
              <ArrowLeft className="size-4.5" />
            </Button>
            {event.title}
            <Button
              variant="ghost"
              size="icon-sm"
              className="size-6.5"
              onClick={() => setShowInfoModal(true)}
              aria-label="Event details"
            >
              <Info className="size-4.5" />
            </Button>
          </div>
        }
        topSubtitle={event.dateRange}
        avatar={event.logo}
        avatarShape="square"
        rightContent={
          <ActionCluster>
            <div className="flex flex-col items-start rounded-xl bg-muted px-4 py-2 whitespace-nowrap text-muted-foreground">
              <span className="text-[0.6875rem] leading-[1.2] font-semibold opacity-80">
                Published
              </span>
              <span className="text-sm leading-[1.2] font-bold text-foreground">
                {photosQuery.data ? photos.length : "–"}
              </span>
            </div>
          </ActionCluster>
        }
      />

      <div className="container pt-6">
        <FilterBar
          search={
            <SearchInput
              value={search.text}
              onChange={search.setText}
              placeholder="Search riders, horses, classes, photo ID"
            />
          }
          filters={
            <FilterDropdown
              label="Photographer"
              value={photographer}
              defaultValue={ALL_PHOTOGRAPHERS}
              options={photographerOptions}
              onChange={(next) => updateFilters({ photographer: next })}
              disabled={photos.length === 0}
            />
          }
          count={photosQuery.data && plural(visiblePhotos.length, "photo")}
          onClear={hasFilters ? clearFilters : undefined}
        />

        {photosQuery.isPending ? (
          <div aria-busy="true" className={photoGridClass}>
            <span className="sr-only">Loading photos…</span>
            {Array.from({ length: 8 }).map((_, index) => (
              <PhotoCardSkeleton key={index} />
            ))}
          </div>
        ) : photosQuery.isError ? (
          <EmptyState
            icon={<AlertCircle />}
            title="Photos could not be loaded"
            description={photosQuery.error.message}
          >
            <Button variant="outline" onClick={() => photosQuery.refetch()}>
              Try again
            </Button>
          </EmptyState>
        ) : photos.length === 0 ? (
          <EmptyState
            icon={<ImageOff />}
            title="No photos yet"
            description="No photographer has published photos for this event yet."
          />
        ) : visiblePhotos.length === 0 ? (
          <NoMatches
            title="No photos match your filters"
            onClear={clearFilters}
          />
        ) : (
          <div className={photoGridClass}>
            {visiblePhotos.map((photo) => {
              const isCover = photo.id === coverPhotoId
              return (
                <div key={photo.id} className="group/cover relative">
                  <PhotoCard
                    photo={photo}
                    onClick={setPreviewPhoto}
                    showCartActions={false}
                    showShareActions={false}
                  />
                  {isCover && (
                    <Badge className="pointer-events-none absolute top-3 left-3 z-30">
                      Cover
                    </Badge>
                  )}
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <GlassButton
                          title="Photo actions"
                          aria-label="Photo actions"
                          disabled={saveCover.isPending}
                          // On hover/focus or while open; always on touch screens, which have no hover
                          className="absolute top-3 right-3 z-30 opacity-0 transition-opacity group-hover/cover:opacity-100 focus-visible:opacity-100 data-popup-open:opacity-100 pointer-coarse:opacity-100"
                        />
                      }
                    >
                      <MoreHorizontal />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-44">
                      {isCover ? (
                        <DropdownMenuItem
                          onClick={() => saveCover.mutate(null)}
                        >
                          <ImageMinus />
                          Remove cover
                        </DropdownMenuItem>
                      ) : (
                        <DropdownMenuItem
                          onClick={() => saveCover.mutate(photo.id)}
                        >
                          <ImageUp />
                          Set as cover
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <PhotoPreviewDialog
        src={previewPhoto?.src}
        onClose={() => setPreviewPhoto(null)}
      />

      <EventDetailsDialog
        event={event}
        open={showInfoModal}
        onOpenChange={setShowInfoModal}
      />
    </div>
  )
}

/** First load: header and photo cards as placeholders */
function AdminEventDetailSkeleton() {
  return (
    <div aria-busy="true" className="min-h-screen bg-background">
      <span className="sr-only">Loading event…</span>
      <TitleHeader
        compact
        variant="workspace"
        title={<Skeleton className="h-[0.8em] w-56 rounded-sm bg-border" />}
        topSubtitle={<Skeleton className="h-[0.8em] w-24 rounded-sm" />}
        avatar={<Skeleton className="size-full rounded-md" />}
        avatarShape="square"
      />
      <div aria-hidden="true" className="container pt-24">
        <div className={photoGridClass}>
          {Array.from({ length: 8 }).map((_, index) => (
            <PhotoCardSkeleton key={index} />
          ))}
        </div>
      </div>
    </div>
  )
}
