import { describe, expect, it } from "vitest";
import { clampSize, GOLDEN_RATIO, resolveSize } from "@/lib/chart-options";

describe("plot size", () => {
  it("defaults to the golden ratio, 1200 wide", () => {
    const s = resolveSize(null, null);
    expect(s).toEqual({ width: 1200, height: 742, custom: false });
    expect(s.width / s.height).toBeCloseTo(GOLDEN_RATIO, 2);
  });
  it("uses both values when both are set", () => {
    expect(resolveSize(1000, 600)).toEqual({ width: 1000, height: 600, custom: true });
  });
  it("completes a single value with the golden ratio", () => {
    expect(resolveSize(809, null)).toEqual({ width: 809, height: 500, custom: true });
    expect(resolveSize(null, 500)).toEqual({ width: 809, height: 500, custom: true });
  });
  it("keeps typed values inside the limits", () => {
    expect(clampSize(50, "width")).toBe(300);
    expect(clampSize(9999, "width")).toBe(2000);
    expect(clampSize(50, "height")).toBe(200);
    expect(clampSize(9999, "height")).toBe(1500);
    expect(clampSize(800, "width")).toBe(800);
  });
});
