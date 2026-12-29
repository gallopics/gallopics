import { useCallback, useEffect, useMemo, useState } from "react"
import {
  useQueries,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query"

import type { EventMatch } from "@/lib/eventSearchLink"
import type { ApiPhoto } from "@/data/apiClient"
import {
  eventKeys,
  eventPhotoSearchQueryOptions,
  eventsListQueryOptions,
} from "@/data/queries/events"
import type { EventData } from "@/types"

interface PhotoSearchResult {
  query: string
  matchedIds: Record<string, true>
  matches: Record<string, EventMatch>
  /** Per event: the query and the found photos' tag text, for the search bar */
  searchIndex: Record<string, string>
  /** Some events couldn't be searched, so matches may be missing */
  failed: boolean
}

const NO_EVENTS: EventData[] = []
const NO_MATCHES: Record<string, true> = {}
const NO_EVENT_MATCHES: Record<string, EventMatch> = {}
const NO_SEARCH: PhotoSearchResult = {
  query: "",
  matchedIds: {},
  matches: {},
  searchIndex: {},
  failed: false,
}

/** How well a tag value matches the query (higher is better) */
function getMatchScore(value: string, lowerQuery: string) {
  const normalizedValue = value.trim().toLowerCase()
  if (!normalizedValue) return 0
  if (normalizedValue === lowerQuery) return 5
  if (normalizedValue.startsWith(lowerQuery)) return 4
  if (normalizedValue.split(/\s+/).some((word) => word.startsWith(lowerQuery)))
    return 3
  if (normalizedValue.includes(lowerQuery)) return 2
  return 0
}

/** The best matching tag (or photographer) of the found photos */
function getBestMatch(
  photos: ApiPhoto[],
  lowerQuery: string
): EventMatch | undefined {
  const candidates: EventMatch[] = photos.flatMap((photo) => [
    ...(photo.tags ?? []).map((tag) => ({ type: tag.type, value: tag.value })),
    { type: "photographer", value: photo.photographer_display_name || "" },
  ])

  return candidates
    .filter((candidate) => getMatchScore(candidate.value, lowerQuery) > 0)
    .sort(
      (a, b) =>
        getMatchScore(b.value, lowerQuery) -
          getMatchScore(a.value, lowerQuery) || a.value.length - b.value.length
    )[0]
}

/** The matches of one finished search, from each event's found photos */
function toPhotoSearchResult(
  query: string,
  results: Array<readonly [string, ApiPhoto[] | undefined]>
): PhotoSearchResult {
  const lowerQuery = query.toLowerCase()
  const result: PhotoSearchResult = {
    query,
    matchedIds: {},
    matches: {},
    searchIndex: {},
    failed: results.some(([, photos]) => !photos),
  }

  results.forEach(([eventId, photos]) => {
    if (!photos?.length) return
    result.matchedIds[eventId] = true
    const match = getBestMatch(photos, lowerQuery)
    if (match) result.matches[eventId] = match
    const photoText = photos
      .flatMap((photo) => [
        photo.photographer_display_name,
        photo.class_name,
        photo.event_class_name,
        ...(photo.tags ?? []).map((tag) => tag.value),
      ])
      .filter(Boolean)
      .join(" ")
    result.searchIndex[eventId] = [query, photoText].filter(Boolean).join(" ")
  })

  return result
}

/**
 * The public events list, filtered by a search query: the events' own
 * details plus their photos' tags (rider, horse, class, photographer).
 * Used by the home page and the header search on every other page.
 */
export function useEventSearch(searchQuery: string) {
  const queryClient = useQueryClient()
  // Same list for everyone, admins included: only events with photos
  const eventsQuery = useQuery(eventsListQueryOptions(true))
  const events = eventsQuery.data ?? NO_EVENTS
  const isLoadingEvents = eventsQuery.isPending
  // Only when there is nothing to show (a failed refetch keeps the list)
  const eventsError = eventsQuery.data
    ? null
    : (eventsQuery.error?.message ?? null)

  const trimmedQuery = searchQuery.trim()
  const searchableEvents = useMemo(
    () => events.filter((event) => event.photoCount !== 0),
    [events]
  )
  const needsPhotoSearch =
    trimmedQuery.length >= 2 && searchableEvents.length > 0

  // The photo search runs once typing pauses
  const [debouncedQuery, setDebouncedQuery] = useState("")
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(trimmedQuery), 250)
    return () => window.clearTimeout(timer)
  }, [trimmedQuery])
  const photoSearchQuery =
    needsPhotoSearch && debouncedQuery.length >= 2 ? debouncedQuery : ""

  // Search the photos' tags (rider, horse, class, photographer) of each event
  const combineSearch = useCallback(
    (results: UseQueryResult<ApiPhoto[]>[]) =>
      // One event failing doesn't hide the matches of the others
      results.length > 0 && results.every((result) => !result.isPending)
        ? toPhotoSearchResult(
            photoSearchQuery,
            results.map(
              (result, index) =>
                [searchableEvents[index].id, result.data] as const
            )
          )
        : null,
    [photoSearchQuery, searchableEvents]
  )
  const finishedSearch = useQueries({
    queries: photoSearchQuery
      ? searchableEvents.map((event) =>
          eventPhotoSearchQueryOptions(event.id, photoSearchQuery)
        )
      : [],
    combine: combineSearch,
  })

  /** Result of the last finished photo search; kept while the next one runs */
  const [photoSearch, setPhotoSearch] = useState(NO_SEARCH)
  if (finishedSearch && finishedSearch !== photoSearch) {
    setPhotoSearch(finishedSearch)
  }

  const photoMatchedEventIds = needsPhotoSearch
    ? photoSearch.matchedIds
    : NO_MATCHES
  /** Per event, the photo tag that matched; none when the event's own details match */
  const eventMatches = useMemo(() => {
    if (!needsPhotoSearch) return NO_EVENT_MATCHES
    const lowerQuery = trimmedQuery.toLowerCase()
    return Object.fromEntries(
      events.flatMap((event) => {
        const match = photoSearch.matches[event.id]
        const eventDetailsMatch = [
          event.name,
          event.city,
          event.country,
          event.discipline,
          event.photographer?.name,
        ].some((value) => value?.toLowerCase().includes(lowerQuery))
        return match && !eventDetailsMatch ? [[event.id, match] as const] : []
      })
    )
  }, [events, needsPhotoSearch, photoSearch.matches, trimmedQuery])
  const eventSearchIndex = photoSearch.searchIndex
  // A failed search counts as running again while it is retried
  const isSearchingPhotoMetadata =
    needsPhotoSearch &&
    (photoSearch.query !== trimmedQuery ||
      (photoSearch.failed && !finishedSearch))
  const photoSearchFailed =
    needsPhotoSearch && photoSearch.failed && !isSearchingPhotoMetadata
  const retryPhotoSearch = () =>
    void queryClient.refetchQueries({
      queryKey: eventKeys.all,
      type: "active",
      predicate: (query) => query.state.status === "error",
    })

  const filteredEvents = useMemo(() => {
    const query = trimmedQuery.toLowerCase()
    if (!query) return events

    return events.filter((event) => {
      const searchableText = [
        event.name,
        event.city,
        event.country,
        event.discipline,
        event.photographer?.name,
        eventSearchIndex[event.id],
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()

      return (
        searchableText.includes(query) ||
        Boolean(photoMatchedEventIds[event.id])
      )
    })
  }, [events, eventSearchIndex, photoMatchedEventIds, trimmedQuery])

  return {
    isLoadingEvents,
    eventsError,
    filteredEvents,
    eventSearchIndex,
    eventMatches,
    isSearchingPhotoMetadata,
    photoSearchFailed,
    retryPhotoSearch,
  }
}
