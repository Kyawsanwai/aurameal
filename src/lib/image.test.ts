import { describe, expect, it } from "vitest";
import { computeScaledSize, stripDataUrlPrefix } from "./image";

describe("image processing helpers", () => {
  it("scales landscape images down proportionally to maxSide", () => {
    expect(computeScaledSize(2048, 1024, 1024)).toEqual({ width: 1024, height: 512 });
  });

  it("scales portrait images down proportionally to thumbnail maxSide", () => {
    expect(computeScaledSize(1200, 1600, 160)).toEqual({ width: 120, height: 160 });
  });

  it("never upscales images smaller than maxSide", () => {
    expect(computeScaledSize(600, 800, 1024)).toEqual({ width: 600, height: 800 });
  });

  it("strips JPEG data URL prefix cleanly", () => {
    expect(stripDataUrlPrefix("data:image/jpeg;base64,abc123==")).toBe("abc123==");
    expect(stripDataUrlPrefix("rawbase64")).toBe("rawbase64");
  });
});
