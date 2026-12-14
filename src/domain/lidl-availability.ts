export const LIDL_INITIAL_TTL_DAYS = 30;
export const LIDL_MIN_TTL_DAYS = 21;
export const LIDL_MAX_TTL_DAYS = 180;
export const LIDL_REAPPEARANCE_STEP_DAYS = 30;
export const LIDL_CAMPAIGN_GAP_DAYS = 14;
export const LIDL_PURCHASED_MIN_TTL_DAYS = 90;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface ExistingLidlSeenState {
  lastSeenAt: Date;
  ttlDays: number;
}

export interface UnseenLidlProductState {
  lastSeenAt: Date;
  ttlDays: number;
  purchaseCount: number;
}

export interface UnseenLidlResolution {
  keepAvailable: boolean;
  nextTtlDays: number;
}

export function computeNextLidlTtlOnSeen(
  existing: ExistingLidlSeenState | undefined,
  now: Date,
): number {
  if (!existing) {
    return LIDL_INITIAL_TTL_DAYS;
  }

  const daysSinceLastSeen =
    (now.getTime() - existing.lastSeenAt.getTime()) / MS_PER_DAY;

  if (daysSinceLastSeen >= LIDL_CAMPAIGN_GAP_DAYS) {
    return Math.min(
      LIDL_MAX_TTL_DAYS,
      existing.ttlDays + LIDL_REAPPEARANCE_STEP_DAYS,
    );
  }

  return existing.ttlDays;
}

export function resolveUnseenLidlProduct(
  product: UnseenLidlProductState,
  now: Date,
): UnseenLidlResolution {
  const effectiveTtlDays =
    product.purchaseCount > 0
      ? Math.max(product.ttlDays, LIDL_PURCHASED_MIN_TTL_DAYS)
      : product.ttlDays;

  const daysSinceLastSeen =
    (now.getTime() - product.lastSeenAt.getTime()) / MS_PER_DAY;

  if (daysSinceLastSeen <= effectiveTtlDays) {
    return {
      keepAvailable: true,
      nextTtlDays: product.ttlDays,
    };
  }

  return {
    keepAvailable: false,
    nextTtlDays: Math.max(
      LIDL_MIN_TTL_DAYS,
      Math.floor(product.ttlDays / 2),
    ),
  };
}
