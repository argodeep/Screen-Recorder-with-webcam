// Saving a video without making another copy of it in memory.

interface PickerWindow {
  showSaveFilePicker?: (options: {
    suggestedName: string;
    types: { description: string; accept: Record<string, string[]> }[];
  }) => Promise<FileSystemFileHandle>;
}

/**
 * Asks where to save. Must be called directly from a click.
 * Returns a file handle (Chrome, Edge), null when the browser has no save
 * dialog and a normal download should be used, or "cancelled".
 */
export async function pickFile(
  name: string,
  mimeType: string,
): Promise<FileSystemFileHandle | null | "cancelled"> {
  const { showSaveFilePicker } = window as unknown as PickerWindow;
  if (!showSaveFilePicker) return null;
  const [type] = mimeType.split(";");
  try {
    return await showSaveFilePicker.call(window, {
      suggestedName: name,
      types: [
        {
          description: "Video",
          accept: { [type]: [name.slice(name.lastIndexOf("."))] },
        },
      ],
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      return "cancelled";
    }
    return null; // For example, blocked inside an iframe.
  }
}

export function download(url: string, name: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
}

/** Streams the video to the chosen file, or downloads it. */
export async function writeVideo(
  handle: FileSystemFileHandle | null,
  video: { blob: Blob; url: string; name: string },
) {
  if (!handle) return download(video.url, video.name);
  await video.blob.stream().pipeTo(await handle.createWritable());
}
