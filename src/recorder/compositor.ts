import { cameraBox, fitInside, type CameraLayout } from "./media";

const WIDTH = 1920;
const HEIGHT = 1080;
const FPS = 30;

export interface Compositor {
  stream: MediaStream;
  dispose: () => void;
}

async function playVideo(stream: MediaStream): Promise<HTMLVideoElement> {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  await video.play();
  return video;
}

/**
 * Draws the screen (with the webcam on top, if there is one) into one video
 * track, and mixes microphone and shared-tab/system audio into one track.
 * It does not own the input streams: the caller stops those.
 */
export async function createCompositor(
  screen: MediaStream,
  devices: MediaStream,
  getLayout: () => CameraLayout,
): Promise<Compositor> {
  const screenVideo = await playVideo(screen);
  const cameraVideo = devices.getVideoTracks().length
    ? await playVideo(devices)
    : null;

  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("Canvas is not available in this browser.");

  const draw = () => {
    context.fillStyle = "#000";
    context.fillRect(0, 0, WIDTH, HEIGHT);

    if (screenVideo.videoWidth) {
      const box = fitInside(
        screenVideo.videoWidth,
        screenVideo.videoHeight,
        WIDTH,
        HEIGHT,
      );
      context.drawImage(screenVideo, box.x, box.y, box.width, box.height);
    }
    if (cameraVideo?.videoWidth) {
      const box = cameraBox(
        cameraVideo.videoWidth,
        cameraVideo.videoHeight,
        WIDTH,
        HEIGHT,
        getLayout(),
      );
      context.drawImage(cameraVideo, box.x, box.y, box.width, box.height);
    }
  };
  draw();

  const stream = canvas.captureStream(FPS);

  const audioInputs = [devices, screen].filter(
    (input) => input.getAudioTracks().length > 0,
  );
  let audio: AudioContext | null = null;
  if (audioInputs.length > 0) {
    audio = new AudioContext();
    const destination = audio.createMediaStreamDestination();
    for (const input of audioInputs) {
      audio.createMediaStreamSource(input).connect(destination);
    }
    await audio.resume();
    stream.addTrack(destination.stream.getAudioTracks()[0]);
  }

  const ticker = new Worker(new URL("./ticker.worker.ts", import.meta.url), {
    type: "module",
  });
  ticker.onmessage = draw;
  ticker.postMessage(FPS);

  return {
    stream,
    dispose() {
      ticker.terminate();
      stream.getTracks().forEach((track) => track.stop());
      screenVideo.srcObject = null;
      if (cameraVideo) cameraVideo.srcObject = null;
      void audio?.close();
    },
  };
}
