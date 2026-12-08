import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import App from "./App";

function stubMedia(getUserMedia: () => Promise<MediaStream>) {
  vi.stubGlobal("MediaRecorder", class {});
  vi.stubGlobal("navigator", {
    mediaDevices: { getUserMedia, getDisplayMedia: vi.fn() },
  });
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("App", () => {
  it("explains when screen recording is unsupported", () => {
    render(<App />);
    expect(screen.getByRole("alert").textContent).toMatch(/cannot record/);
  });

  it("does not ask for the camera until the user clicks", () => {
    const getUserMedia = vi.fn();
    stubMedia(getUserMedia);
    render(<App />);
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it("shows a message when permission is denied", async () => {
    stubMedia(() =>
      Promise.reject(new DOMException("denied", "NotAllowedError")),
    );
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/denied/);
  });

  it("offers only webcam recording where the screen cannot be captured", () => {
    vi.stubGlobal("MediaRecorder", class {});
    vi.stubGlobal("navigator", {
      userAgent: "Mozilla/5.0 (iPhone)",
      mediaDevices: { getUserMedia: vi.fn() },
    });
    render(<App />);
    const mode = screen.getByRole<HTMLSelectElement>("combobox", {
      name: "Record",
    });
    expect(mode.value).toBe("camera");
  });
});
