export function describe(error: unknown): string {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError") {
      return "Permission was denied. Allow access and try again.";
    }
    if (error.name === "NotFoundError") {
      return "No camera or microphone was found.";
    }
    if (error.name === "NotReadableError") {
      return "The camera or microphone is being used by another app.";
    }
    if (error.name === "OverconstrainedError") {
      return "The selected camera or microphone is not available.";
    }
  }
  return error instanceof Error ? error.message : String(error);
}

export const stopTracks = (stream: MediaStream | null) =>
  stream?.getTracks().forEach((track) => track.stop());
