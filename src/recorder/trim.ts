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

/**
 * Cuts the recording to [start, end] seconds, keeping its container type.
 * With a `handle` the result is written straight into that file. Without one
 * it is returned as a Blob, backed by browser disk storage where possible.
 */
export async function trim(
  blob: Blob,
  start: number,
  end: number,
  onProgress: (fraction: number) => void,
  handle: FileSystemFileHandle | null,
): Promise<{ blob: Blob; remove: () => Promise<void> } | null> {
  const input = open(blob);
  const temporary = handle ? null : await createDiskFile();
  const writable = handle
    ? await handle.createWritable()
    : (temporary?.writable ?? null);
  const memory = writable ? null : new BufferTarget();
  try {
    const mp4 = blob.type.startsWith("video/mp4");
    const output = new Output({
      format: mp4 ? new Mp4OutputFormat() : new WebMOutputFormat(),
      target: memory ?? new StreamTarget(writable!, { chunked: true }),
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

    if (handle) return null;
    return {
      blob: new Blob(
        [temporary ? await temporary.read() : memory!.buffer!],
        { type: blob.type },
      ),
      remove: async () => temporary?.remove(),
    };
  } catch (error) {
    await writable?.abort().catch(() => {});
    await temporary?.remove();
    throw error;
  } finally {
    input.dispose();
  }
}
