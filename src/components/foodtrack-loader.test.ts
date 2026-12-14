import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FoodTrackLoader } from "./foodtrack-loader";
import {
  buildRollingPeelPath,
  CLOSED_LID_PATH,
  computeLoaderFrame,
  LID_LEFT_X,
  LID_LENGTH,
  REDUCED_MOTION_FRAME,
} from "./foodtrack-loader-motion";

describe("FoodTrackLoader", () => {
  it("renders accessible status markup with the yogurt lid, cup, and spoon", () => {
    const html = renderToStaticMarkup(createElement(FoodTrackLoader));

    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("--ft-loader-delay:400ms");
    expect(html).toContain("ft-loader-lid");
    expect(html).toContain("ft-loader-cup");
    expect(html).toContain("ft-loader-spoon");
    expect(html).toContain(CLOSED_LID_PATH);
    expect(html).toContain("Cargando...");
  });

  it("supports custom label, delayMs, and fullscreen layout", () => {
    const html = renderToStaticMarkup(
      createElement(FoodTrackLoader, {
        label: "Cargando lista...",
        delayMs: 0,
        variant: "fullscreen",
      }),
    );

    expect(html).toContain("Cargando lista...");
    expect(html).toContain("--ft-loader-delay:0ms");
    expect(html).toContain("fixed inset-0");
  });
});

describe("foodtrack-loader-motion", () => {
  it("starts flush at the left rim edge without protruding past LID_LEFT_X", () => {
    expect(buildRollingPeelPath(0)).toBe(CLOSED_LID_PATH);

    const earlyPeel = buildRollingPeelPath(0.9);
    const arcMatch = earlyPeel.match(/A [\d.]+ [\d.]+ 0 \d 1 ([\d.]+) ([\d.]+)/);
    expect(arcMatch).not.toBeNull();
    expect(Number(arcMatch?.[1])).toBeGreaterThanOrEqual(LID_LEFT_X);
  });

  it("peels left-to-right, detaches completely, and lands the spoon in the exact logo state", () => {
    const sealed = computeLoaderFrame(0.04);
    expect(sealed.lidPath).toBe(CLOSED_LID_PATH);
    expect(sealed.lidOpacity).toBe(1);
    expect(sealed.spoonOpacity).toBe(0);

    const midPeel = computeLoaderFrame(0.35);
    expect(midPeel.lidPath).toContain(" A ");
    expect(midPeel.lidPath).toContain(" C ");
    expect(midPeel.lidOpacity).toBe(1);
    expect(midPeel.spoonOpacity).toBe(0);

    const detached = computeLoaderFrame(0.66);
    expect(detached.lidTx).toBeGreaterThan(0);
    expect(detached.lidTy).toBeLessThan(0);
    expect(detached.lidOpacity).toBeLessThan(0.2);

    const logoHold = computeLoaderFrame(0.86);
    expect(logoHold.lidOpacity).toBe(0);
    expect(logoHold.spoonOpacity).toBe(1);
    expect(logoHold.spoonTx).toBe(0);
    expect(logoHold.spoonTy).toBe(0);

    expect(buildRollingPeelPath(LID_LENGTH)).toContain(" C ");
    expect(REDUCED_MOTION_FRAME.lidOpacity).toBe(0);
    expect(REDUCED_MOTION_FRAME.spoonOpacity).toBe(1);
  });
});
