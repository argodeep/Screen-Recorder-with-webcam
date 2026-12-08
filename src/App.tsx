import { useCallback, useEffect, useState } from "react";
import {
  isMobile,
  type CameraLayout,
  type Corner,
  type Mode,
  type Size,
} from "./recorder/media";
import { useDevices } from "./recorder/useDevices";
import { useRecorder } from "./recorder/useRecorder";
import Review from "./Review";
import Timer from "./Timer";

const isSupported = () =>
  typeof navigator.mediaDevices?.getUserMedia === "function" &&
  typeof window.MediaRecorder === "function";

const canCaptureScreen = () =>
  typeof navigator.mediaDevices?.getDisplayMedia === "function" &&
  !isMobile(navigator.userAgent, navigator.maxTouchPoints);

export default function App() {
  const [screenAllowed] = useState(canCaptureScreen);
  const [layout, setLayout] = useState<CameraLayout>({
    corner: "bottom-right",
    size: "small",
  });
  const recorder = useRecorder(layout);
  const devices = useDevices(screenAllowed ? "both" : "camera", recorder.busy);

  const { phase } = recorder;
  const { mode, useMic, cameraId, micId } = devices.choice;
  const active = phase === "recording" || phase === "paused";
  const locked = phase !== "off";
  const preview = recorder.preview ?? devices.stream;
  const { closeIfDisconnected, close } = devices;
  const finished = phase === "off" ? recorder.recording : null;

  useEffect(() => {
    if (phase === "off") closeIfDisconnected();
  }, [phase, closeIfDisconnected]);

  // Turn the camera off while the recording is being reviewed.
  useEffect(() => {
    if (finished) close();
  }, [finished, close]);

  const showPreview = useCallback(
    (video: HTMLVideoElement | null) => {
      if (video) video.srcObject = preview;
    },
    [preview],
  );

  const status = {
    off: devices.stream
      ? "Ready to record."
      : "Choose your settings, then turn on your devices.",
    starting: "Starting…",
    recording: "Recording",
    paused: "Paused",
    saving: "Saving…",
  }[phase];

  const options = (list: MediaDeviceInfo[], kind: string) =>
    list.map((device, index) => (
      <option key={device.deviceId} value={device.deviceId}>
        {device.label || `${kind} ${index + 1}`}
      </option>
    ));

  return (
    <main>
      <h1>Youtube Tutorial Maker</h1>

      {!isSupported() ? (
        <p role="alert">This browser cannot record video.</p>
      ) : finished ? (
        <>
          {recorder.error && <p role="alert">{recorder.error}</p>}
          <Review
            key={finished.url}
            recording={finished}
            saved={recorder.saved}
            onSaved={recorder.markSaved}
            onDone={() => {
              recorder.discard();
              void devices.enable();
            }}
          />
        </>
      ) : (
        <>
          <div className="settings card">
            <label>
              Record
              <select
                value={mode}
                disabled={locked}
                onChange={(event) =>
                  devices.change({ mode: event.target.value as Mode })
                }
              >
                <option value="both" disabled={!screenAllowed}>
                  Screen + webcam
                </option>
                <option value="screen" disabled={!screenAllowed}>
                  Screen only
                </option>
                <option value="camera">Webcam only</option>
              </select>
            </label>

            {mode !== "screen" && devices.cameras.length > 0 && (
              <label>
                Camera
                <select
                  value={cameraId}
                  disabled={locked}
                  onChange={(event) =>
                    devices.change({ cameraId: event.target.value })
                  }
                >
                  {options(devices.cameras, "Camera")}
                </select>
              </label>
            )}

            <label className="check">
              <input
                type="checkbox"
                checked={useMic}
                disabled={locked}
                onChange={(event) =>
                  devices.change({ useMic: event.target.checked })
                }
              />
              Microphone
            </label>

            {useMic && devices.mics.length > 0 && (
              <label>
                Mic
                <select
                  value={micId}
                  disabled={locked}
                  onChange={(event) =>
                    devices.change({ micId: event.target.value })
                  }
                >
                  {options(devices.mics, "Microphone")}
                </select>
              </label>
            )}

            {mode === "both" && (
              <>
                <label>
                  Webcam corner
                  <select
                    value={layout.corner}
                    onChange={(event) =>
                      setLayout({
                        ...layout,
                        corner: event.target.value as Corner,
                      })
                    }
                  >
                    <option value="top-left">Top left</option>
                    <option value="top-right">Top right</option>
                    <option value="bottom-left">Bottom left</option>
                    <option value="bottom-right">Bottom right</option>
                  </select>
                </label>
                <label>
                  Webcam size
                  <select
                    value={layout.size}
                    onChange={(event) =>
                      setLayout({ ...layout, size: event.target.value as Size })
                    }
                  >
                    <option value="small">Small</option>
                    <option value="medium">Medium</option>
                    <option value="large">Large</option>
                  </select>
                </label>
              </>
            )}
          </div>

          {!screenAllowed && (
            <p className="meta">
              This device cannot record its screen from a web page. Webcam
              recording works.
            </p>
          )}

          <div className="stage">
            <video
              ref={showPreview}
              autoPlay
              muted
              playsInline
              aria-label="Preview"
            />
            {!preview && <p>Preview appears here</p>}
            {active && (
              <div className={`badge ${phase}`}>
                <Timer running={phase === "recording"} />
              </div>
            )}
          </div>

          <p role="status">{status}</p>
          {(recorder.error || devices.error) && (
            <p role="alert">{recorder.error || devices.error}</p>
          )}

          <div className="controls">
            {phase === "off" && !devices.stream && (
              <button
                className="primary"
                onClick={devices.enable}
                disabled={devices.pending}
              >
                Continue
              </button>
            )}
            {((phase === "off" && devices.stream) || phase === "starting") && (
              <button
                className="primary"
                onClick={() => recorder.start(mode, devices.stream!)}
                disabled={phase === "starting" || devices.pending}
              >
                Start recording
              </button>
            )}
            {active && (
              <>
                <button onClick={recorder.togglePause}>
                  {phase === "paused" ? "Resume" : "Pause"}
                </button>
                <button className="primary" onClick={recorder.stop}>
                  Stop recording
                </button>
              </>
            )}
          </div>
        </>
      )}

      <footer>
        Developed by{" "}
        <a
          href="https://github.com/argodeep"
          target="_blank"
          rel="noopener noreferrer"
        >
          Arghyadeep
        </a>
      </footer>
    </main>
  );
}
