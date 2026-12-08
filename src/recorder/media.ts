// Pure helpers: no browser side effects, so they are easy to test.

const FORMATS = [
  // H.264 + AAC in MP4: what video editors and players handle best.
  "video/mp4;codecs=avc1.640028,mp4a.40.2",
  "video/mp4;codecs=avc1.42E028,mp4a.40.2",
  // WebM for browsers that cannot encode MP4.
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
];

/** Best supported recording type, or "" to let the browser choose. */
export function pickMimeType(isSupported: (type: string) => boolean): string {
  return FORMATS.find(isSupported) ?? "";
}

export function fileName(mimeType: string, date = new Date()): string {
  const extension = mimeType.startsWith("video/mp4") ? "mp4" : "webm";
  const stamp = date.toISOString().slice(0, 19).replace(/:/g, "-");
  return `tutorial-${stamp}.${extension}`;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Scales a source to fit inside the frame without stretching, centred. */
export function fitInside(
  sourceWidth: number,
  sourceHeight: number,
  frameWidth: number,
  frameHeight: number,
): Box {
  const scale = Math.min(frameWidth / sourceWidth, frameHeight / sourceHeight);
  const width = Math.round(sourceWidth * scale);
  const height = Math.round(sourceHeight * scale);
  return {
    x: Math.round((frameWidth - width) / 2),
    y: Math.round((frameHeight - height) / 2),
    width,
    height,
  };
}

export type Mode = "both" | "screen" | "camera";
export type Corner = "top-left" | "top-right" | "bottom-left" | "bottom-right";
export type Size = "small" | "medium" | "large";

export interface CameraLayout {
  corner: Corner;
  size: Size;
}

const SIZES: Record<Size, number> = { small: 0.15, medium: 0.22, large: 0.3 };

/** Webcam overlay in the chosen corner, keeping the camera's aspect ratio. */
export function cameraBox(
  cameraWidth: number,
  cameraHeight: number,
  frameWidth: number,
  frameHeight: number,
  { corner, size }: CameraLayout,
): Box {
  let width = Math.round(frameWidth * SIZES[size]);
  let height = Math.round((width * cameraHeight) / cameraWidth);
  // A portrait camera must not grow past half the frame height.
  if (height > frameHeight / 2) {
    height = Math.round(frameHeight / 2);
    width = Math.round((height * cameraWidth) / cameraHeight);
  }
  return {
    x: corner.endsWith("left") ? 0 : frameWidth - width,
    y: corner.startsWith("top") ? 0 : frameHeight - height,
    width,
    height,
  };
}

/** Phones and tablets cannot capture the screen from a web page. */
export function isMobile(userAgent: string, touchPoints: number): boolean {
  // iPadOS reports itself as a Mac, so touch support gives it away.
  return (
    /Android|iPhone|iPad|iPod/i.test(userAgent) ||
    (/Macintosh/.test(userAgent) && touchPoints > 1)
  );
}
