// Saving a file the user chose a place for.
// Chrome / Edge: the system "Save as" window opens, so the user picks the folder and file name
// (the browser remembers the last folder). Other browsers have no such window: the file is downloaded
// into the browser's download folder instead.

const SAVE_PICKER_ID = 'year-screenshots';     // lets the browser remember the last folder for this feature
const DOWNLOAD_URL_LIFETIME_MS = 60000;

export const canChooseSaveLocation = typeof window.showSaveFilePicker === 'function';

// Must be called straight from a click handler (the browser requires a fresh user gesture to open the window).
// Resolves to a target for writeToTarget(), or null when the user cancels.
export async function askSaveTarget({ suggestedName, mimeType, extension, description }) {
  if (!canChooseSaveLocation) return { kind: 'download', name: suggestedName };
  try {
    const handle = await window.showSaveFilePicker({
      id: SAVE_PICKER_ID,
      suggestedName,
      types: [{ description, accept: { [mimeType]: [extension] } }]
    });
    return { kind: 'file', handle };
  } catch (error) {
    if (error?.name === 'AbortError') return null;     // the user closed the window
    throw error;
  }
}

export async function writeToTarget(target, blob) {
  if (target.kind === 'file') {
    const writable = await target.handle.createWritable();
    try { await writable.write(blob); }
    finally { await writable.close(); }
    return;
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = target.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_URL_LIFETIME_MS);
}
