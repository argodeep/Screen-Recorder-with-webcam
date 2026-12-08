import { useCallback, useEffect, useRef, useState } from "react";
import { createCompositor, type Compositor } from "./compositor";
import { describe, stopTracks } from "./errors";
import {
  fileName,
  pickMimeType,
  type CameraLayout,
  type Mode,
} from "./media";
import { createChunkStore, removeOldRecordings } from "./storage";

export type Phase = "off" | "starting" | "recording" | "paused" | "saving";

export interface Recording {
  url: string;
  name: string;
  blob: Blob;
  remove: () => Promise<void>;
}

export function download({ url, name }: { url: string; name: string }) {
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
}

export function useRecorder(layout: CameraLayout) {
  const [phase, setPhase] = useState<Phase>("off");
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<MediaStream | null>(null);
  const [recording, setRecording] = useState<Recording | null>(null);

  const screen = useRef<MediaStream | null>(null);
  const compositor = useRef<Compositor | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const busy = useRef(false);

  // Read on every frame, so the webcam can be moved while recording.
  const layoutRef = useRef(layout);
  useEffect(() => {
    layoutRef.current = layout;
  }, [layout]);

  const release = useCallback(() => {
    compositor.current?.dispose();
    compositor.current = null;
    stopTracks(screen.current);
    screen.current = null;
    recorder.current = null;
    busy.current = false;
    setPreview(null);
  }, []);

  useEffect(() => release, [release]);

  useEffect(() => {
    void removeOldRecordings().catch(() => {});
  }, []);

  // Free the previous recording's memory and disk space when it is replaced.
  useEffect(() => {
    if (!recording) return;
    return () => {
      URL.revokeObjectURL(recording.url);
      void recording.remove();
    };
  }, [recording]);

  // Warn before closing the tab while a recording would be lost.
  const unsaved =
    phase === "recording" || phase === "paused" || phase === "saving";
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  const stop = useCallback(() => {
    if (recorder.current && recorder.current.state !== "inactive") {
      recorder.current.stop();
    }
  }, []);

  const start = useCallback(
    async (mode: Mode, devices: MediaStream) => {
      setError("");
      setPhase("starting");
      busy.current = true;
      try {
        let source = devices;
        if (mode !== "camera") {
          screen.current = await navigator.mediaDevices.getDisplayMedia({
            video: {
              width: { ideal: 1920 },
              height: { ideal: 1080 },
              frameRate: { ideal: 30 },
            },
            audio: true,
          });
          compositor.current = await createCompositor(
            screen.current,
            devices,
            () => layoutRef.current,
          );
          source = compositor.current.stream;
        }

        const mimeType = pickMimeType((type) =>
          MediaRecorder.isTypeSupported(type),
        );
        const options = {
          mimeType,
          videoBitsPerSecond: 8_000_000,
          // Chrome hands over MP4 data at keyframes. Frequent ones keep the
          // recording flowing to disk. Other browsers ignore this.
          videoKeyFrameIntervalDuration: 2000,
        };
        const mediaRecorder = new MediaRecorder(source, options);
        const store = await createChunkStore(() => {
          setError("Browser storage is full, so the recording was stopped.");
          stop();
        });
        let hasData = false;
        mediaRecorder.ondataavailable = ({ data }) => {
          if (data.size === 0) return;
          hasData = true;
          store.add(data);
        };
        mediaRecorder.onerror = () => {
          setError("Recording failed. Anything captured so far is kept.");
        };
        // Runs for the Stop button, the browser's "Stop sharing" and errors.
        mediaRecorder.onstop = async () => {
          const type = mediaRecorder.mimeType || mimeType;
          release();
          setPhase("saving");
          try {
            if (!hasData) return await store.remove();
            const blob = await store.finish(type);
            const result = {
              url: URL.createObjectURL(blob),
              name: fileName(type),
              blob,
              remove: store.remove,
            };
            setRecording(result);
            download(result);
          } catch (cause) {
            setError(describe(cause));
          } finally {
            setPhase("off");
          }
        };

        // Sharing may have been stopped while we were still setting up.
        const [videoTrack] = (screen.current ?? devices).getVideoTracks();
        if (videoTrack.readyState === "ended") {
          await store.remove();
          release();
          setPhase("off");
          return;
        }
        videoTrack.addEventListener("ended", stop, { once: true });

        recorder.current = mediaRecorder;
        mediaRecorder.start(2000);
        setPreview(source);
        setPhase("recording");
      } catch (cause) {
        release();
        setPhase("off");
        setError(describe(cause));
      }
    },
    [release, stop],
  );

  const togglePause = useCallback(() => {
    const current = recorder.current;
    if (current?.state === "recording") {
      current.pause();
      setPhase("paused");
    } else if (current?.state === "paused") {
      current.resume();
      setPhase("recording");
    }
  }, []);

  return {
    phase,
    busy,
    error,
    preview,
    recording,
    discard: () => setRecording(null),
    start,
    stop,
    togglePause,
  };
}
