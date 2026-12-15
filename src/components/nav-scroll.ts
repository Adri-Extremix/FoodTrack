export interface MobileNavScrollState {
  hidden: boolean;
  lastY: number;
  anchorY: number;
  direction: "up" | "down" | null;
}

export interface MobileNavScrollOptions {
  /** Always reveal the bar when scrollY is at or above this offset (px). */
  topRevealOffset?: number;
  /** Minimum scrollY before the bar is allowed to hide (px). */
  hideStartOffset?: number;
  /** Downward travel distance required to hide the bar (px). */
  hideDelta?: number;
  /** Upward travel distance required to reveal the bar (px). */
  revealDelta?: number;
}

export const DEFAULT_MOBILE_NAV_SCROLL_OPTIONS: Required<MobileNavScrollOptions> =
  {
    topRevealOffset: 24,
    hideStartOffset: 56,
    hideDelta: 16,
    revealDelta: 8,
  };

export function createInitialMobileNavScrollState(
  initialY = 0,
): MobileNavScrollState {
  const clampedY = Math.max(0, initialY);
  return {
    hidden: false,
    lastY: clampedY,
    anchorY: clampedY,
    direction: null,
  };
}

export function nextMobileNavScrollState(
  state: MobileNavScrollState,
  rawScrollY: number,
  maxScrollY?: number,
  options?: MobileNavScrollOptions,
): MobileNavScrollState {
  const { topRevealOffset, hideStartOffset, hideDelta, revealDelta } = {
    ...DEFAULT_MOBILE_NAV_SCROLL_OPTIONS,
    ...options,
  };

  const upperBound =
    typeof maxScrollY === "number" ? Math.max(0, maxScrollY) : Infinity;
  const clampedY = Math.max(0, Math.min(rawScrollY, upperBound));

  if (clampedY <= topRevealOffset) {
    return {
      hidden: false,
      lastY: clampedY,
      anchorY: clampedY,
      direction: null,
    };
  }

  const delta = clampedY - state.lastY;
  if (delta === 0) {
    return state;
  }

  const nextDirection: "up" | "down" = delta > 0 ? "down" : "up";
  const anchorY =
    nextDirection === state.direction ? state.anchorY : state.lastY;
  const travel = Math.abs(clampedY - anchorY);

  let hidden = state.hidden;
  if (
    nextDirection === "down" &&
    !hidden &&
    clampedY >= hideStartOffset &&
    travel >= hideDelta
  ) {
    hidden = true;
  } else if (nextDirection === "up" && hidden && travel >= revealDelta) {
    hidden = false;
  }

  return {
    hidden,
    lastY: clampedY,
    anchorY,
    direction: nextDirection,
  };
}
