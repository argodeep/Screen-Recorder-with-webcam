import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { describe, stopTracks } from "./errors";
import type { Mode } from "./media";

export interface DeviceChoice {
  mode: Mode;
  useMic: boolean;
  cameraId: string;
  micId: string;
}

function constraints({ mode, useMic, cameraId, micId }: DeviceChoice) {
  const pick = (id: string) => (id ? { deviceId: { exact: id } } : {});
  // A full-frame webcam needs more pixels than a small overlay.
  const [width, height] = mode === "camera" ? [1920, 1080] : [640, 480];
  return {
    video: mode !== "screen" && {
      width: { ideal: width },
      height: { ideal: height },
      ...pick(cameraId),
    },
    audio: useMic && {
      echoCancellation: true,
      noiseSuppression: true,
      ...pick(micId),
    },
  };
}

/** Owns the camera and microphone: permission, selection and release. */
export function useDevices(
  initialMode: Mode,
  recording: RefObject<boolean>,
) {
  const [choice, setChoice] = useState<DeviceChoice>({
    mode: initialMode,
    useMic: true,
    cameraId: "",
    micId: "",
  });
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [list, setList] = useState<MediaDeviceInfo[]>([]);

  const current = useRef<MediaStream | null>(null);
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    const devices = await navigator.mediaDevices?.enumerateDevices?.();
    // Browsers hide ids until permission is granted.
    if (devices) setList(devices.filter((device) => device.deviceId));
  }, []);

  useEffect(() => {
    const media = navigator.mediaDevices;
    media?.addEventListener?.("devicechange", refresh);
    return () => media?.removeEventListener?.("devicechange", refresh);
  }, [refresh]);

  const close = useCallback(() => {
    latest.current += 1;
    stopTracks(current.current);
    current.current = null;
    setStream(null);
    setPending(false);
  }, []);

  useEffect(() => close, [close]);

  const open = useCallback(
    async (next: DeviceChoice) => {
      const request = ++latest.current;
      setPending(true);
      setError("");
      try {
        const wanted = constraints(next);
        // Screen only without a mic needs no permission at all.
        const result =
          wanted.video || wanted.audio
            ? await navigator.mediaDevices.getUserMedia(wanted)
            : new MediaStream();
        if (request !== latest.current) return stopTracks(result);

        stopTracks(current.current);
        current.current = result;
        for (const track of result.getTracks()) {
          track.addEventListener("ended", () => {
            if (current.current !== result) return;
            setError("A camera or microphone was disconnected.");
            // Mid-recording, keep the other tracks running.
            if (!recording.current) close();
          });
        }
        setStream(result);
        setChoice({
          ...next,
          cameraId:
            result.getVideoTracks()[0]?.getSettings().deviceId ?? next.cameraId,
          micId:
            result.getAudioTracks()[0]?.getSettings().deviceId ?? next.micId,
        });
        await refresh();
      } catch (cause) {
        if (request === latest.current) setError(describe(cause));
      } finally {
        if (request === latest.current) setPending(false);
      }
    },
    [close, refresh, recording],
  );

  /** Releases a device that was unplugged while it was being recorded. */
  const closeIfDisconnected = useCallback(() => {
    const tracks = current.current?.getTracks() ?? [];
    if (tracks.some((track) => track.readyState === "ended")) close();
  }, [close]);

  /** Changes a setting, reopening the devices if they are already on. */
  const change = (patch: Partial<DeviceChoice>) => {
    const next = { ...choice, ...patch };
    setChoice(next);
    setError("");
    if (patch.mode) close();
    else if (stream || pending) void open(next);
  };

  return {
    choice,
    change,
    stream,
    pending,
    error,
    enable: () => open(choice),
    close,
    closeIfDisconnected,
    cameras: list.filter((device) => device.kind === "videoinput"),
    mics: list.filter((device) => device.kind === "audioinput"),
  };
}
