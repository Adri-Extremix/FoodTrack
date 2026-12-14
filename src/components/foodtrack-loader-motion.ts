export const LOADER_CYCLE_MS = 2200;

export const LID_LEFT_X = 8.75;
export const LID_RIGHT_X = 18.05;
export const LID_Y = 10.12;
export const LID_LENGTH = LID_RIGHT_X - LID_LEFT_X;

export const CLOSED_LID_PATH = `M ${LID_RIGHT_X} ${LID_Y} L ${LID_LEFT_X} ${LID_Y}`;

const ROLL_RADIUS = 0.86;
const PULL_ANGLE_RAD = (25 * Math.PI) / 180;
const MAX_ROLL_PHI = Math.PI - PULL_ANGLE_RAD;
const TURN_ARC_LENGTH = ROLL_RADIUS * MAX_ROLL_PHI;

export interface LoaderFrameState {
  lidPath: string;
  lidOpacity: number;
  lidTx: number;
  lidTy: number;
  cupDy: number;
  spoonTx: number;
  spoonTy: number;
  spoonOpacity: number;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutQuart(t: number): number {
  return 1 - Math.pow(1 - t, 4);
}

function easeInQuad(t: number): number {
  return t * t;
}

/**
 * Builds an inextensible rolling-peel SVG path for a foil lid peeling from left
 * to right across [LID_LEFT_X, LID_RIGHT_X] at LID_Y.
 *
 * Because x(phi) = LID_LEFT_X + R * (phi - sin(phi)) >= LID_LEFT_X for all
 * phi >= 0, the peeled corner lifts directly off the left rim edge without ever
 * protruding past it, and total arc length remains constant throughout the peel.
 */
export function buildRollingPeelPath(peeledLength: number): string {
  const s = Math.max(0, Math.min(LID_LENGTH, peeledLength));
  if (s < 0.02) {
    return CLOSED_LID_PATH;
  }

  const xf = LID_LEFT_X + s;
  const phi = Math.min(s / ROLL_RADIUS, MAX_ROLL_PHI);
  const cx = xf;
  const cy = LID_Y - ROLL_RADIUS;

  const endX = cx - ROLL_RADIUS * Math.sin(phi);
  const endY = cy + ROLL_RADIUS * Math.cos(phi);
  const largeArc = phi > Math.PI ? 1 : 0;

  let d =
    `M ${LID_RIGHT_X.toFixed(2)} ${LID_Y.toFixed(2)} ` +
    `L ${xf.toFixed(2)} ${LID_Y.toFixed(2)} ` +
    `A ${ROLL_RADIUS.toFixed(2)} ${ROLL_RADIUS.toFixed(2)} 0 ${largeArc} 1 ` +
    `${endX.toFixed(2)} ${endY.toFixed(2)}`;

  const tailLen = s - TURN_ARC_LENGTH;
  if (tailLen > 0.01) {
    const txDir = Math.cos(PULL_ANGLE_RAD);
    const tyDir = -Math.sin(PULL_ANGLE_RAD);
    const curlRad = ((10 * Math.PI) / 180) * Math.min(1, tailLen / 5.5);
    const endDirX = Math.cos(PULL_ANGLE_RAD + curlRad);
    const endDirY = -Math.sin(PULL_ANGLE_RAD + curlRad);

    const c1x = endX + txDir * (tailLen * 0.45);
    const c1y = endY + tyDir * (tailLen * 0.45);

    const tipX = endX + (txDir * 0.45 + endDirX * 0.55) * tailLen;
    const tipY = endY + (tyDir * 0.45 + endDirY * 0.55) * tailLen;

    const c2x = tipX - endDirX * (tailLen * 0.35);
    const c2y = tipY - endDirY * (tailLen * 0.35);

    d +=
      ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)} ` +
      `${c2x.toFixed(2)} ${c2y.toFixed(2)} ` +
      `${tipX.toFixed(2)} ${tipY.toFixed(2)}`;
  }

  return d;
}

/**
 * Computes the complete loader SVG transform/opacity state for normalized cycle
 * progress p in [0, 1):
 *   0.00 - 0.09: Sealed yogurt with flush foil lid
 *   0.09 - 0.56: Inextensible rolling sticker peel (left -> right)
 *   0.56 - 0.67: Clean detach off right rim, gliding up-right and fading out
 *   0.67 - 0.80: FoodTrack spoon enters along its 22-deg axis into the cup
 *   0.80 - 0.93: Holds exact FoodTrackLogo silhouette
 *   0.93 - 1.00: Smooth crossfade back to sealed yogurt for next cycle
 */
export function computeLoaderFrame(progress: number): LoaderFrameState {
  const p = ((progress % 1) + 1) % 1;

  let lidPath = CLOSED_LID_PATH;
  let lidOpacity = 1;
  let lidTx = 0;
  let lidTy = 0;
  let cupDy = 0;
  let spoonProgress = 0;
  let spoonOpacity = 0;

  if (p <= 0.09) {
    // Sealed resting beat
  } else if (p <= 0.56) {
    const raw = (p - 0.09) / 0.47;
    const u = Math.pow(raw, 1.18);
    lidPath = buildRollingPeelPath(u * LID_LENGTH);
    cupDy = Math.sin(raw * Math.PI) * 0.2;
  } else if (p <= 0.67) {
    const v = easeOutCubic((p - 0.56) / 0.11);
    lidPath = buildRollingPeelPath(LID_LENGTH);
    lidTx = v * 4.2;
    lidTy = -v * 2.2;
    lidOpacity = clamp01(1 - easeInQuad(v) * 1.1);
  } else if (p <= 0.8) {
    lidOpacity = 0;
    const sp = easeOutQuart((p - 0.67) / 0.13);
    spoonProgress = sp;
    spoonOpacity = clamp01(sp * 2.4);
    cupDy = Math.sin(sp * Math.PI) * 0.18;
  } else if (p <= 0.93) {
    lidOpacity = 0;
    spoonProgress = 1;
    spoonOpacity = 1;
  } else {
    const r = clamp01((p - 0.93) / 0.07);
    lidPath = CLOSED_LID_PATH;
    lidOpacity = r;
    spoonProgress = 1;
    spoonOpacity = 1 - r;
  }

  const inv = 1 - spoonProgress;
  return {
    lidPath,
    lidOpacity,
    lidTx,
    lidTy,
    cupDy,
    spoonTx: inv === 0 ? 0 : -1.15 * inv,
    spoonTy: inv === 0 ? 0 : -3.0 * inv,
    spoonOpacity,
  };
}

/** Static final logo state used when prefers-reduced-motion is enabled. */
export const REDUCED_MOTION_FRAME: LoaderFrameState = {
  lidPath: CLOSED_LID_PATH,
  lidOpacity: 0,
  lidTx: 0,
  lidTy: 0,
  cupDy: 0,
  spoonTx: 0,
  spoonTy: 0,
  spoonOpacity: 1,
};
