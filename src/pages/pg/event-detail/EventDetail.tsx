import { useMemo, useState } from "react"
import { useNavigate, useParams } from "react-router"
import { useQuery } from "@tanstack/react-query"
import { AlertCircle } from "lucide-react"

import { ALL_FOLDERS, getFolderValue, UNCATEGORISED } from "@/lib/photoFolders"
import { matchesPhotoSearch } from "@/lib/photoSearch"
import { plural } from "@/lib/plural"
import { useDeletePhotosWithUndo } from "@/hooks/useDeletePhotosWithUndo"
import { useUrlParams, useUrlSearch } from "@/hooks/useUrlParams"
import { useWorkspacePhotos } from "@/hooks/useWorkspaceData"
import { useAuth } from "@/context/AuthContext"
import type { Photo } from "@/context/PhotographerContext"
import { useWorkspace } from "@/context/WorkspaceContext"
import type { ApiPhotoFolder } from "@/data/apiClient"
import { eventScheduleQueryOptions } from "@/data/queries/events"
import {
  bookingsQueryOptions,
  foldersQueryOptions,
  myPhotosQueryOptions,
  pgEventQueryOptions,
  toWorkspaceEvents,
} from "@/data/queries/photographer"
import { Button } from "@/components/ui/button"
import { ConfirmDialog } from "@/components/ConfirmDialog"
import { EmptyState } from "@/components/EmptyState"
import { FilterBar, NoMatches } from "@/components/FilterBar"
import { PhotoPreviewDialog } from "@/components/PhotoPreviewDialog"
import { ScopedSearchBar } from "@/components/ScopedSearchBar"
import { EventDetailsDialog } from "@/pages/pg/components/EventDetailsDialog"
import { PhotoFolderBar } from "@/pages/pg/components/PhotoFolderBar"
import { PhotoDetailsSheet } from "@/pages/pg/photo-details/PhotoDetailsSheet"

import {
  ClassesTab,
  toClassDays,
  toUploadParams,
  type ClassDay,
} from "./ClassesTab"
import { EventDetailSkeleton } from "./EventDetailSkeleton"
import { EventHeader, UploadsTabRow, type EventTab } from "./EventHeader"
import { FilterSidebar } from "./FilterSidebar"
import {
  ALL_CHIP,
  buildChips,
  buildSearchOptions,
  matchesChip,
  UPLOAD_STATUSES,
} from "./photoFilters"
import { emptyGridText, PhotoGrid } from "./PhotoGrid"
import { SelectionBar } from "./SelectionBar"

const NO_FOLDERS: ApiPhotoFolder[] = []
const NO_CLASS_DAYS: ClassDay[] = []
const URL_DEFAULTS = {
  tab: "uploads",
  folder: ALL_FOLDERS,
  filter: ALL_CHIP,
}

/** The studio's view of one event: its uploads, by folder, tag and search */
export function EventDetail() {
  const { eventId } = useParams<{ eventId: string }>()
  const navigate = useNavigate()
  const { basePath } = useWorkspace()
  const deletePhotosWithUndo = useDeletePhotosWithUndo()
  const { isPhotographer } = useAuth()
  const bookingsQuery = useQuery({
    ...bookingsQueryOptions(),
    enabled: isPhotographer,
    select: toWorkspaceEvents,
  })
  const workspacePhotos = useWorkspacePhotos()
  // First load of the photos only (refetches keep showing them)
  const { isPending: isPhotosPending } = useQuery({
    ...myPhotosQueryOptions(),
    enabled: isPhotographer,
  })
  const isLoadingPhotos = isPhotographer && isPhotosPending
  // The photographer's own folders in this event (private)
  const { data: folders = NO_FOLDERS, isLoading: isLoadingFolders } = useQuery({
    ...foldersQueryOptions(eventId ?? ""),
    enabled: isPhotographer && !!eventId,
  })

  const bookedEvent = eventId
    ? bookingsQuery.data?.find((e) => e.id === eventId)
    : undefined
  const bookingsSettled = !isPhotographer || !bookingsQuery.isPending
  // Events the photographer has not booked (or admins open) come from the API
  const apiEventQuery = useQuery({
    ...pgEventQueryOptions(eventId ?? ""),
    enabled: !!eventId && !bookedEvent && bookingsSettled,
  })
  const event = bookedEvent || apiEventQuery.data
  const isLoadingEvent =
    !bookedEvent && (!bookingsSettled || apiEventQuery.isLoading)
  const eventPhotos = useMemo(
    () =>
      eventId
        ? workspacePhotos.filter((photo) => photo.eventId === eventId)
        : [],
    [eventId, workspacePhotos]
  )
  const canUploadPhotos = event?.canUploadPhotos !== false
  // The schedule, to pick the class an upload goes to (the same query as the
  // public event page). Only where uploading is allowed.
  const scheduleQuery = useQuery({
    ...eventScheduleQueryOptions(eventId ?? ""),
    enabled: !!eventId && !!event && canUploadPhotos,
    select: toClassDays,
  })
  const classDays = scheduleQuery.data ?? NO_CLASS_DAYS
  const classCount = classDays.reduce((sum, d) => sum + d.classes.length, 0)
  // Shown while loading; hidden when the event has no schedule (or it failed)
  const showClassesTab =
    !!event &&
    canUploadPhotos &&
    !scheduleQuery.isError &&
    (scheduleQuery.isPending || classCount > 0)
  // The photographer's own public (ready) photos
  const publishedCount = eventPhotos.filter(
    (photo) => photo.status === "uploadedUnpublished"
  ).length

  const [
    { tab: activeTab, folder: activeFolder, filter: activeChip },
    updateUrl,
  ] = useUrlParams(URL_DEFAULTS)
  const search = useUrlSearch()
  const [pickedIds, setPickedIds] = useState<Set<string>>(new Set())
  const [isPanelOpen, setIsPanelOpen] = useState(false)
  const [activePanelTab, setActivePanelTab] = useState<"tags" | "price">("tags")
  // What the panel edits: the selection when it opened, or one card's photo.
  // Kept after closing, so the slide-out still shows it.
  const [panelIds, setPanelIds] = useState<Set<string>>(new Set())
  // The photos to delete: the selection or one card. Kept after closing, so
  // the dialog's title doesn't change while it fades out.
  const [deleteIds, setDeleteIds] = useState<Set<string>>(new Set())
  const [isDeleteOpen, setIsDeleteOpen] = useState(false)
  const [previewSrc, setPreviewSrc] = useState<string>()
  const [showInfoModal, setShowInfoModal] = useState(false)
  // "Choose the class…": the top Upload button was pressed
  const [showClassHint, setShowClassHint] = useState(false)
  const tab: EventTab =
    showClassesTab && activeTab === "classes" ? "classes" : "uploads"

  const uploadPhotos = useMemo(
    () => eventPhotos.filter((p) => UPLOAD_STATUSES.includes(p.status)),
    [eventPhotos]
  )
  // A folder deleted elsewhere (e.g. another tab) falls back to All. Not while
  // the folders load: photos outside the folder could be selected until then.
  const currentFolder =
    isLoadingFolders ||
    [ALL_FOLDERS, UNCATEGORISED].includes(activeFolder) ||
    folders.some((folder) => folder.id === activeFolder)
      ? activeFolder
      : ALL_FOLDERS
  const folderPhotos = useMemo(
    () =>
      currentFolder === ALL_FOLDERS
        ? uploadPhotos
        : uploadPhotos.filter((p) => getFolderValue(p) === currentFolder),
    [currentFolder, uploadPhotos]
  )
  const searchOptions = useMemo(
    () =>
      buildSearchOptions(
        folderPhotos.filter((p) => matchesChip(p, activeChip))
      ),
    [activeChip, folderPhotos]
  )
  // The chips count what the search leaves
  const foundPhotos = useMemo(() => {
    const term = search.text.trim().toLowerCase()
    return term
      ? folderPhotos.filter((p) => matchesPhotoSearch(p, term))
      : folderPhotos
  }, [folderPhotos, search.text])
  const chips = useMemo(
    () => buildChips(foundPhotos, activeChip),
    [activeChip, foundPhotos]
  )
  // Only useful when photos have tags; stays when a search finds nothing
  const showSidebar = useMemo(
    () => buildChips(uploadPhotos, ALL_CHIP).length > 1,
    [uploadPhotos]
  )
  const displayedPhotos = useMemo(
    () => foundPhotos.filter((p) => matchesChip(p, activeChip)),
    [activeChip, foundPhotos]
  )
  // Only photos on screen count as selected. An edit, a move or an undone
  // delete can put a picked photo outside the filters, where it would be
  // edited or deleted unseen.
  const selectedIds = useMemo(
    () =>
      new Set(
        displayedPhotos.filter((p) => pickedIds.has(p.id)).map((p) => p.id)
      ),
    [displayedPhotos, pickedIds]
  )
  const hasFilters = activeChip !== ALL_CHIP || search.text !== ""

  const handleFolderChange = (folder: string) => {
    if (folder === activeFolder) return
    updateUrl({ folder, filter: ALL_CHIP })
    setPickedIds(new Set())
    setIsPanelOpen(false)
  }

  // A new filter starts a new selection, like a folder change
  const handleSearchChange = (term: string) => {
    // Escape in the empty search reports a change too
    if (term === search.text) return
    search.setText(term)
    setPickedIds(new Set())
  }
  const handleChipChange = (filter: string) => {
    updateUrl({ filter })
    setPickedIds(new Set())
  }
  const clearFilters = () => {
    search.clear()
    updateUrl({ filter: ALL_CHIP })
    setPickedIds(new Set())
  }

  // A plain click selects only this photo (or clears it); Shift/Ctrl/Cmd adds or
  // removes it, and so does any click while something is selected (PhotoGrid)
  const handleToggleSelect = (photo: Photo, multiSelect: boolean) => {
    const next = new Set(multiSelect ? selectedIds : [])
    if (selectedIds.has(photo.id) && (multiSelect || selectedIds.size === 1))
      next.delete(photo.id)
    else next.add(photo.id)
    setPickedIds(next)
  }

  /** Edit one photo from its card, without touching the selection */
  const openEditor = (photo: Photo, tab: "tags" | "price") => {
    setPanelIds(new Set([photo.id]))
    setActivePanelTab(tab)
    setIsPanelOpen(true)
  }

  const askDelete = (ids: Set<string>) => {
    setDeleteIds(ids)
    setIsDeleteOpen(true)
  }

  /** The one delete flow: the page's dialog and the panel's both end here */
  const deletePhotos = (ids: Set<string>) => {
    const previousSelection = selectedIds
    setIsPanelOpen(false)
    setPickedIds((prev) => new Set([...prev].filter((id) => !ids.has(id))))
    // Undo puts them back and restores the selection; the API delete waits for the toast
    deletePhotosWithUndo(
      eventPhotos.filter((p) => ids.has(p.id)),
      `${ids.size} photo${ids.size > 1 ? "s" : ""} deleted`,
      () => setPickedIds(previousSelection)
    )
  }

  const handleConfirmDelete = () => {
    setIsDeleteOpen(false)
    deletePhotos(deleteIds)
  }

  // Guard after all hooks — safe to return early now
  if (!event && isLoadingEvent)
    // Booked events have no logo; once the bookings are in, this is an API event (with one)
    return <EventDetailSkeleton withLogo={bookingsSettled} />
  if (!event)
    return (
      <EmptyState
        icon={<AlertCircle />}
        title={apiEventQuery.error?.message || "Event not found"}
      />
    )

  /** The upload page; a class's params tag the upload with that class */
  const openUpload = (classParams?: Record<string, string>) => {
    const params = new URLSearchParams({
      eventId: event.id,
      from: "event",
      ...classParams,
    })
    navigate(`${basePath}/upload?${params.toString()}`)
  }

  const handleUpload = () => {
    // Photos are matched to riders and horses only within a class: pick one
    if (showClassesTab) {
      updateUrl({ tab: "classes" })
      setShowClassHint(true)
    }
    // No schedule: upload without a class
    else openUpload()
  }

  const handleTabChange = (next: EventTab) => {
    updateUrl({ tab: next })
    setShowClassHint(false)
  }

  return (
    <div>
      <EventHeader
        event={event}
        publishedCount={publishedCount}
        onInfo={() => setShowInfoModal(true)}
      />
      <UploadsTabRow
        count={uploadPhotos.length}
        classCount={
          showClassesTab
            ? scheduleQuery.isPending
              ? null
              : classCount
            : undefined
        }
        tab={tab}
        onTabChange={handleTabChange}
        // On the Classes tab each class has its own Upload button
        canUpload={canUploadPhotos && tab !== "classes"}
        onUpload={handleUpload}
      />

      {tab === "classes" ? (
        <ClassesTab
          days={classDays}
          isLoading={scheduleQuery.isPending}
          showHint={showClassHint}
          onUpload={(eventClass) => openUpload(toUploadParams(eventClass))}
        />
      ) : (
        <div className="container pt-6">
          {(uploadPhotos.length > 0 || folders.length > 0) && (
            <PhotoFolderBar
              eventId={event.id}
              folders={folders}
              photos={uploadPhotos}
              eventPhotos={eventPhotos}
              value={currentFolder}
              onChange={handleFolderChange}
            />
          )}
          <div className="flex items-start gap-8 max-md:flex-col max-md:items-stretch max-md:gap-0">
            {showSidebar && (
              <FilterSidebar
                chips={chips}
                activeChip={activeChip}
                onChange={handleChipChange}
              />
            )}
            <div className="min-w-0 flex-1">
              {(isLoadingPhotos || uploadPhotos.length > 0) && (
                <FilterBar
                  search={
                    <ScopedSearchBar
                      placeholder="Search riders, horses, photo ID"
                      options={searchOptions}
                      value={search.text}
                      onChange={handleSearchChange}
                    />
                  }
                  count={
                    isLoadingPhotos
                      ? undefined
                      : plural(displayedPhotos.length, "photo")
                  }
                  onClear={hasFilters ? clearFilters : undefined}
                  actions={
                    displayedPhotos.length > 0 && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="max-md:h-11"
                        onClick={() =>
                          setPickedIds(
                            new Set(displayedPhotos.map((p) => p.id))
                          )
                        }
                      >
                        Select all
                      </Button>
                    )
                  }
                  summary={
                    selectedIds.size > 0 ? (
                      <SelectionBar
                        selectedCount={selectedIds.size}
                        onEdit={() => {
                          setPanelIds(selectedIds)
                          setActivePanelTab("tags")
                          setIsPanelOpen(true)
                        }}
                        onDelete={() => askDelete(selectedIds)}
                        onClear={() => {
                          setPickedIds(new Set())
                          setIsPanelOpen(false)
                        }}
                      />
                    ) : undefined
                  }
                />
              )}
              {!isLoadingPhotos &&
              hasFilters &&
              displayedPhotos.length === 0 ? (
                <NoMatches
                  title="No photos match your filters"
                  onClear={clearFilters}
                />
              ) : (
                <PhotoGrid
                  event={event}
                  photos={displayedPhotos}
                  isLoading={isLoadingPhotos}
                  emptyText={emptyGridText(currentFolder, canUploadPhotos)}
                  selectedIds={selectedIds}
                  onToggleSelect={handleToggleSelect}
                  onEdit={openEditor}
                  onDelete={(photo) => askDelete(new Set([photo.id]))}
                  onPreview={setPreviewSrc}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Always mounted for the slide animation */}
      <PhotoDetailsSheet
        isOpen={isPanelOpen}
        selectedIds={panelIds}
        allPhotos={eventPhotos}
        activeTab={activePanelTab}
        onClose={() => setIsPanelOpen(false)}
        onDelete={() => deletePhotos(panelIds)}
        // Moved photos may have left the folder on screen: unselect them
        onMoved={() =>
          setPickedIds(
            (prev) => new Set([...prev].filter((id) => !panelIds.has(id)))
          )
        }
      />

      <PhotoPreviewDialog
        src={previewSrc}
        onClose={() => setPreviewSrc(undefined)}
      />

      <ConfirmDialog
        open={isDeleteOpen}
        onCancel={() => setIsDeleteOpen(false)}
        onConfirm={handleConfirmDelete}
        title={`Delete photo${deleteIds.size > 1 ? "s" : ""}?`}
        description="This will remove the selected photo(s) from the event. You can undo it for a few seconds afterwards."
        confirmLabel="Delete"
      />

      <EventDetailsDialog
        event={event}
        open={showInfoModal}
        onOpenChange={setShowInfoModal}
      />
    </div>
  )
}
