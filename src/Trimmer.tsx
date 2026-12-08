import { useEffect, useRef, useState } from "react";
import { describe } from "./recorder/errors";
import { download, type Recording } from "./recorder/useRecorder";

const time = (seconds: number) => {
  const tenths = Math.round(seconds * 10);
  const rest = ((tenths % 600) / 10).toFixed(1).padStart(4, "0");
  return `${Math.floor(tenths / 600)}:${rest}`;
};

/** Playback of the last recording, with start/end trimming. */
export default function Trimmer({ recording }: { recording: Recording }) {
  const [duration, setDuration] = useState(0);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [progress, setProgress] = useState<number | null>(null);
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

  const seek = (seconds: number) => {
    if (video.current) video.current.currentTime = seconds;
  };

  const save = async () => {
    setError("");
    setProgress(0);
    try {
      const { trim } = await import("./recorder/trim");
      const result = await trim(recording.blob, start, end, setProgress);
      discardCopy();
      const url = URL.createObjectURL(result.blob);
      copy.current = { url, remove: result.remove };
      download({ url, name: recording.name.replace(/\./, "-trimmed.") });
    } catch (cause) {
      setError(describe(cause));
    } finally {
      setProgress(null);
    }
  };

  const unchanged = start === 0 && end === duration;

  return (
    <section aria-label="Last recording">
      <h2>Last recording</h2>
      <video ref={video} src={recording.url} controls playsInline />
      <p>
        <a href={recording.url} download={recording.name}>
          Download {recording.name}
        </a>
      </p>
      {duration > 0 && (
        <fieldset disabled={progress !== null}>
          <legend>Trim</legend>
          <label>
            Start {time(start)}
            <input
              type="range"
              min={0}
              max={duration}
              step="any"
              value={start}
              onChange={(event) => {
                const value = Math.min(Number(event.target.value), end - 0.5);
                setStart(Math.max(0, value));
                seek(value);
              }}
            />
          </label>
          <label>
            End {time(end)}
            <input
              type="range"
              min={0}
              max={duration}
              step="any"
              value={end}
              onChange={(event) => {
                const value = Math.max(Number(event.target.value), start + 0.5);
                setEnd(Math.min(duration, value));
                seek(value);
              }}
            />
          </label>
          <button onClick={save} disabled={unchanged}>
            {progress === null
              ? "Save trimmed copy"
              : `Trimming ${Math.round(progress * 100)}%`}
          </button>
        </fieldset>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
