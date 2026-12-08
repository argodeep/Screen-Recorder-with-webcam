import { describe, expect, it } from "vitest";
import {
  cameraBox,
  fileName,
  fitInside,
  isMobile,
  pickMimeType,
} from "./media";

describe("pickMimeType", () => {
  it("prefers MP4 when supported", () => {
    expect(pickMimeType(() => true)).toMatch(/^video\/mp4/);
  });
  it("falls back to WebM", () => {
    expect(pickMimeType((type) => type.startsWith("video/webm"))).toBe(
      "video/webm;codecs=vp9,opus",
    );
  });
  it("lets the browser choose when nothing matches", () => {
    expect(pickMimeType(() => false)).toBe("");
  });
});

describe("fileName", () => {
  const date = new Date("2026-01-02T03:04:05Z");
  it("matches the extension to the recorded type", () => {
    expect(fileName("video/mp4;codecs=avc1", date)).toBe(
      "tutorial-2026-01-02T03-04-05.mp4",
    );
    expect(fileName("video/webm", date)).toMatch(/\.webm$/);
  });
});

describe("layout", () => {
  it("letterboxes a wide screen without stretching it", () => {
    expect(fitInside(2560, 1080, 1920, 1080)).toEqual({
      x: 0,
      y: 135,
      width: 1920,
      height: 810,
    });
  });
  it("keeps the webcam aspect ratio in the chosen corner", () => {
    const layout = { corner: "bottom-right", size: "small" } as const;
    expect(cameraBox(640, 480, 1920, 1080, layout)).toEqual({
      x: 1632,
      y: 864,
      width: 288,
      height: 216,
    });
  });
  it("moves and resizes the webcam", () => {
    const layout = { corner: "top-left", size: "large" } as const;
    expect(cameraBox(640, 480, 1920, 1080, layout)).toEqual({
      x: 0,
      y: 0,
      width: 576,
      height: 432,
    });
  });
  it("limits the height of a portrait webcam", () => {
    const layout = { corner: "top-right", size: "large" } as const;
    expect(cameraBox(480, 960, 1920, 1080, layout)).toMatchObject({
      width: 270,
      height: 540,
    });
  });
});

describe("isMobile", () => {
  it("detects phones and iPads but not desktops", () => {
    expect(isMobile("Mozilla/5.0 (Linux; Android 16)", 5)).toBe(true);
    expect(isMobile("Mozilla/5.0 (Macintosh; Intel Mac OS X)", 5)).toBe(true);
    expect(isMobile("Mozilla/5.0 (Macintosh; Intel Mac OS X)", 0)).toBe(false);
  });
});
