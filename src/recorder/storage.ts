// Recordings are written to the browser's private disk storage (OPFS) while
// recording, so long sessions do not pile up in memory. Where OPFS is not
// available, everything falls back to memory.

const FOLDER = "recordings";
const MAX_AGE = 24 * 60 * 60 * 1000;

async function rootFolder(): Promise<FileSystemDirectoryHandle | null> {
  if (
    typeof navigator.storage?.getDirectory !== "function" ||
    typeof FileSystemFileHandle === "undefined" ||
    !("createWritable" in FileSystemFileHandle.prototype)
  ) {
    return null;
  }
  try {
    const root = await navigator.storage.getDirectory();
    return await root.getDirectoryHandle(FOLDER, { create: true });
  } catch {
    return null; // Blocked, for example by some private browsing modes.
  }
}

/** A new, empty folder for one recording. The name starts with its age. */
async function createFolder() {
  const root = await rootFolder();
  if (!root) return null;
  const name = `${Date.now()}-${crypto.randomUUID()}`;
  try {
    const folder = await root.getDirectoryHandle(name, { create: true });
    const remove = () =>
      root.removeEntry(name, { recursive: true }).catch(() => {});
    return { folder, remove };
  } catch {
    return null;
  }
}

/** Deletes leftovers from tabs that were closed more than a day ago. */
export async function removeOldRecordings() {
  const root = await rootFolder();
  if (!root) return;
  // `keys()` is missing from TypeScript's DOM types.
  const entries = root as unknown as { keys(): AsyncIterable<string> };
  for await (const name of entries.keys()) {
    if (Date.now() - parseInt(name, 10) > MAX_AGE) {
      await root.removeEntry(name, { recursive: true }).catch(() => {});
    }
  }
}

export interface ChunkStore {
  add: (chunk: Blob) => void;
  finish: (type: string) => Promise<Blob>;
  remove: () => Promise<void>;
}

/**
 * Stores each chunk as its own file. A failed write (disk full) therefore
 * cannot damage the chunks already saved; later ones are kept in memory.
 */
export async function createChunkStore(
  onDiskError: () => void,
): Promise<ChunkStore> {
  const disk = await createFolder();
  const parts: Blob[] = [];
  let queue = Promise.resolve();
  let failed = false;

  async function save(chunk: Blob) {
    if (disk && !failed) {
      try {
        const handle = await disk.folder.getFileHandle(String(parts.length), {
          create: true,
        });
        const writable = await handle.createWritable();
        await writable.write(chunk);
        await writable.close();
        parts.push(await handle.getFile());
        return;
      } catch {
        failed = true;
        onDiskError();
      }
    }
    parts.push(chunk);
  }

  return {
    add(chunk) {
      queue = queue.then(() => save(chunk));
    },
    async finish(type) {
      await queue;
      return new Blob(parts, { type });
    },
    async remove() {
      await disk?.remove();
    },
  };
}

/** A single writable file on disk, or null if only memory is available. */
export async function createDiskFile() {
  const disk = await createFolder();
  if (!disk) return null;
  const handle = await disk.folder.getFileHandle("output", { create: true });
  return {
    writable: await handle.createWritable(),
    read: () => handle.getFile(),
    remove: disk.remove,
  };
}
