import { shortPhotoId } from "@/lib/shortPhotoId"

/** Search in a photo grid: ID or short code (as on Sales), tags, file name and photographer */
export const matchesPhotoSearch = (
  photo: {
    id: string
    rider?: string
    horse?: string
    className?: string
    fileName?: string
    photographer?: string
  },
  term: string
) =>
  [
    photo.id,
    shortPhotoId(photo.id),
    photo.rider,
    photo.horse,
    photo.className,
    photo.fileName,
    photo.photographer,
  ].some((value) => value?.toLowerCase().includes(term))
