/** Saves a Blob as a download with this name (the browser's usual download flow) */
export function saveFile(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = fileName
  link.style.display = "none"
  document.body.appendChild(link)
  link.click()
  link.remove()
  // Some browsers read the URL after click() returns
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
