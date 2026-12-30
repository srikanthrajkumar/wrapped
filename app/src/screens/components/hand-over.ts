/**
 * Give the rasika a file: the share sheet where the phone has one for files, else a download.
 * Resolves to whether it was handed over; closing the share sheet is not, and not a failure.
 *
 * Call it straight from the tap with the file already made: a phone refuses the share sheet when
 * it opens too long after.
 */
export async function handOverFile(file: File): Promise<boolean> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      // Closing the share sheet is not a failure; anything else falls back to a download.
      if ((error as Error).name === 'AbortError') return false;
    }
  }
  const url = URL.createObjectURL(file);
  const link = Object.assign(document.createElement('a'), { href: url, download: file.name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
