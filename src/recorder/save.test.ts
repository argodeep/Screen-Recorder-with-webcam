import { afterEach, describe, expect, it, vi } from "vitest";
import { pickFile } from "./save";

afterEach(() => vi.unstubAllGlobals());

const withPicker = (showSaveFilePicker: unknown) =>
  vi.stubGlobal("window", { showSaveFilePicker });

describe("pickFile", () => {
  it("falls back to a download without a save dialog", async () => {
    withPicker(undefined);
    expect(await pickFile("a.mp4", "video/mp4")).toBeNull();
  });

  it("offers the container type without codec details", async () => {
    const picker = vi.fn().mockResolvedValue({});
    withPicker(picker);
    await pickFile("a.mp4", "video/mp4;codecs=avc1");
    expect(picker.mock.calls[0][0].types[0].accept).toEqual({
      "video/mp4": [".mp4"],
    });
  });

  it("does nothing when the user closes the dialog", async () => {
    withPicker(() => Promise.reject(new DOMException("", "AbortError")));
    expect(await pickFile("a.mp4", "video/mp4")).toBe("cancelled");
  });
});
