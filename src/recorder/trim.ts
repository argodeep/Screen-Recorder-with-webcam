// Loaded on demand: the media library is only needed after a recording.
import {
  BlobSource,
  BufferTarget,
  Conversion,
  Input,
  MP4,
  Mp4OutputFormat,
  Output,
  StreamTarget,
  WEBM,
  WebMOutputFormat,
} from "mediabunny";
import { createDiskFile } from "./storage";

const open = (blob: Blob) =>
  new Input({ source: new BlobSource(blob), formats: [MP4, WEBM] });

export async function getDuration(blob: Blob): Promise<number> {
  const input = open(blob);
  try {
    return await input.computeDuration();
  } finally {
    input.dispose();
  }
}

/** Cuts the recording to [start, end] seconds, keeping its container type. */
export async function trim(
  blob: Blob,
  start: number,
  end: number,
  onProgress: (fraction: number) => void,
): Promise<{ blob: Blob; remove: () => Promise<void> }> {
  const input = open(blob);
  const file = await createDiskFile();
  const memory = file ? null : new BufferTarget();
  try {
    const mp4 = blob.type.startsWith("video/mp4");
    const output = new Output({
      format: mp4 ? new Mp4OutputFormat() : new WebMOutputFormat(),
      target: memory ?? new StreamTarget(file!.writable, { chunked: true }),
    });
    const conversion = await Conversion.init({
      input,
      output,
      trim: { start, end },
    });
    // Never hand back a copy that silently lost its picture or sound.
    if (!conversion.isValid || conversion.discardedTracks.length > 0) {
      throw new Error("This browser cannot trim this recording.");
    }
    conversion.onProgress = onProgress;
    await conversion.execute();

    return {
      blob: file
        ? new Blob([await file.read()], { type: blob.type })
        : new Blob([memory!.buffer!], { type: blob.type }),
      remove: async () => file?.remove(),
    };
  } catch (error) {
    await file?.writable.abort().catch(() => {});
    await file?.remove();
    throw error;
  } finally {
    input.dispose();
  }
}
