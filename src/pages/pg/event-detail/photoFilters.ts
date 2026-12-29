import type { Photo } from "@/context/PhotographerContext"
import type { ScopedSearchOption } from "@/components/ScopedSearchBar"
import { NO_TAG } from "@/pages/pg/photo-details/detailsForm"

/** Statuses shown in the Uploads tab */
export const UPLOAD_STATUSES: Photo["status"][] = [
  "uploading",
  "processing",
  "needsReview",
  "uploadedUnpublished",
]

export const ALL_CHIP = "all"

export interface PhotoChip {
  id: string
  label: string
  count: number
}

/** Chip groups in the order shown */
const CHIP_TAGS = [
  { key: "className", prefix: "class" },
  { key: "rider", prefix: "rider" },
  { key: "horse", prefix: "horse" },
] as const

export const matchesChip = (photo: Photo, chipId: string) =>
  chipId === ALL_CHIP ||
  CHIP_TAGS.some(({ key, prefix }) => `${prefix}-${photo[key]}` === chipId)

/**
 * "All", then one chip per class, rider and horse in the photos. The active
 * chip is always one of them, also when no photo is left in it.
 */
export function buildChips(photos: Photo[], activeChip: string): PhotoChip[] {
  const chips: PhotoChip[] = [
    { id: ALL_CHIP, label: "All", count: photos.length },
  ]
  for (const { key, prefix } of CHIP_TAGS) {
    const names = new Set(photos.map((photo) => photo[key]))
    if (activeChip.startsWith(`${prefix}-`))
      names.add(activeChip.slice(prefix.length + 1))
    const values = [...names]
      .filter((value): value is string => !!value && value !== NO_TAG)
      .sort()
    for (const value of values) {
      const id = `${prefix}-${value}`
      chips.push({
        id,
        label: value,
        count: photos.filter((photo) => matchesChip(photo, id)).length,
      })
    }
  }
  return chips
}

/** Riders and horses offered by the search, each once, with its partner */
export function buildSearchOptions(photos: Photo[]) {
  const options: ScopedSearchOption[] = []
  const seen = { rider: new Set<string>(), horse: new Set<string>() }
  for (const photo of photos) {
    for (const type of ["rider", "horse"] as const) {
      const value = photo[type]
      if (!value || value === NO_TAG || seen[type].has(value)) continue
      seen[type].add(value)
      options.push({
        label: value,
        value,
        type,
        subtitle: type === "rider" ? photo.horse : photo.rider,
      })
    }
  }
  return options
}
