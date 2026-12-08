import { useEffect, useRef, useState } from "react";
import { describe } from "./recorder/errors";
import { download, pickFile, writeVideo } from "./recorder/save";
import type { Recording } from "./recorder/useRecorder";

const time = (seconds: number) => {
  const tenths = Math.round(seconds * 10);
  const rest = ((tenths % 600) / 10).toFixed(1).padStart(4, "0");
  return `${Math.floor(tenths / 600)}:${rest}`;
};

const size = (bytes: number) =>
  bytes < 1e9
    ? `${(bytes / 1e6).toFixed(1)} MB`
    : `${(bytes / 1e9).toFixed(2)} GB`;

interface Props {
  recording: Recording;
  saved: boolean;
  onSaved: () => void;
  onDone: () => void;
}

/** The finished recording: watch it, trim it, save it. */
export default function Review({ recording, saved, onSaved, onDone }: Props) {
  const [duration, setDuration] = useState(0);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const video = useRef<HTMLVideoElement>(null);
  const copy = useRef<{ url: string; remove: () => Promise<void> } | null>(
    null,
  );

  const discardCopy = () => {
    if (!copy.current) return;
    URL.revokeObjectURL(copy.current.url);
    void copy.current.remove();
    copy.current = null;
  };
  useEffect(() => discardCopy, []);

  useEffect(() => {
    let stale = false;
    import("./recorder/trim")
      .then(({ getDuration }) => getDuration(recording.blob))
      .then((seconds) => {
        if (stale) return;
        setDuration(seconds);
        setEnd(seconds);
      })
      .catch((cause) => !stale && setError(describe(cause)));
    return () => {
      stale = true;
    };
  }, [recording]);

  const trimmed = duration > 0 && (start > 0 || end < duration);
  const busy = progress !== null;

  const save = async () => {
    setError("");
    setMessage("");
    const name = trimmed
      ? recording.name.replace(/\./, "-trimmed.")
      : recording.name;
    // First, while the click still counts as permission to open the dialog.
    const handle = await pickFile(name, recording.blob.type);
    if (handle === "cancelled") return;
    setProgress(0);
    try {
      if (!trimmed) {
        await writeVideo(handle, recording);
      } else {
        const { trim } = await import("./recorder/trim");
        const result = await trim(
          recording.blob,
          start,
          end,
          setProgress,
          handle,
        );
        if (result) {
          discardCopy();
          const url = URL.createObjectURL(result.blob);
          copy.current = { url, remove: result.remove };
          download(url, name);
        }
      }
      setMessage(handle ? `Saved ${handle.name}` : `Downloading ${name}`);
      onSaved();
    } catch (cause) {
      setError(describe(cause));
    } finally {
      setProgress(null);
    }
  };

  const seek = (seconds: number) => {
    if (video.current) video.current.currentTime = seconds;
  };

  const done = () => {
    if (saved || window.confirm("Delete this recording without saving it?")) {
      onDone();
    }
  };

  return (
    <section aria-label="Your recording">
      <video ref={video} src={recording.url} controls playsInline />

      <p className="meta">
        {recording.name} · {size(recording.blob.size)}
        {duration > 0 && ` · ${time(duration)}`}
      </p>

      {duration > 0 && (
        <fieldset className="card trim" disabled={busy}>
          <legend>Trim (optional)</legend>
          <label>
            <span>Start {time(start)}</span>
            <input
              type="range"
              min={0}
              max={duration}
              step="any"
              value={start}
              onChange={(event) => {
                const value = Math.max(
                  0,
                  Math.min(Number(event.target.value), end - 0.5),
                );
                setStart(value);
                seek(value);
              }}
            />
          </label>
          <label>
            <span>End {time(end)}</span>
            <input
              type="range"
              min={0}
              max={duration}
              step="any"
              value={end}
              onChange={(event) => {
                const value = Math.min(
                  duration,
                  Math.max(Number(event.target.value), start + 0.5),
                );
                setEnd(value);
                seek(value);
              }}
            />
          </label>
        </fieldset>
      )}

      {busy && <progress value={progress} max={1} aria-label="Saving" />}
      <p role="status">{message}</p>
      {error && <p role="alert">{error}</p>}

      <div className="controls">
        <button className="primary" onClick={save} disabled={busy}>
          {busy ? "Saving…" : trimmed ? "Save trimmed video" : "Save video"}
        </button>
        <button onClick={done} disabled={busy}>
          New recording
        </button>
      </div>
    </section>
  );
}
