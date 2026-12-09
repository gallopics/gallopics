import { useState } from "react"
import { Clock, Download } from "lucide-react"

import { formatDate, formatEventDate } from "@/lib/dates"
import { saveFile } from "@/lib/saveFile"
import { shortPhotoId } from "@/lib/shortPhotoId"
import type { Photo } from "@/context/PhotographerContext"
import { api } from "@/data/apiClient"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"

export function PhotoHeader({ photo }: { photo: Photo }) {
  const [downloading, setDownloading] = useState(false)
  const [downloadError, setDownloadError] = useState<string>()

  // The uploaded file as it was, without watermark (needs the session token,
  // so it is fetched and then saved, not opened as a link)
  const downloadOriginal = async () => {
    setDownloading(true)
    setDownloadError(undefined)
    try {
      const { blob, fileName } = await api.downloadMyOriginal(photo.id)
      saveFile(blob, fileName || photo.fileName || `gallopics-${photo.id}.jpg`)
    } catch (e) {
      setDownloadError(
        e instanceof Error && e.message
          ? `Could not download the original: ${e.message}`
          : "Could not download the original. Please try again."
      )
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div className="mb-4">
      <div className="flex items-start gap-4">
        <img
          src={photo.url || undefined}
          alt=""
          className="size-20 rounded-lg bg-muted object-cover"
        />
        <div className="min-w-0 flex-1">
          <div
            className="mb-1 truncate text-sm font-semibold text-foreground"
            title={photo.fileName}
          >
            {photo.fileName}
          </div>
          {/* The same code as on the Sales page */}
          <div className="mb-2 inline-block rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-muted-foreground">
            {shortPhotoId(photo.id)}
          </div>
          <div className="flex items-center gap-1.5 text-[0.8125rem] text-muted-foreground">
            <Clock className="size-3.5" />
            <span>
              {/* Same moment as the time: when it was taken, else when it was uploaded */}
              {photo.takenAt
                ? `${formatEventDate(photo.takenAt)} • `
                : photo.uploadDate && `${formatDate(photo.uploadDate)} • `}
              {photo.timestamp}
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3 text-muted-foreground"
            disabled={downloading}
            aria-busy={downloading || undefined}
            onClick={() => void downloadOriginal()}
          >
            {downloading ? <Spinner /> : <Download />}
            {downloading ? "Downloading…" : "Download original"}
          </Button>
        </div>
      </div>
      {downloadError && (
        <p role="alert" className="mt-2 text-xs text-destructive">
          {downloadError}
        </p>
      )}
    </div>
  )
}
