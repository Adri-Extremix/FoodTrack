import type { EffectivePrice, PriceSnapshot } from "./types";

function isPromoActive(snapshot: PriceSnapshot, now: Date): boolean {
  if (snapshot.promoPrice === null) {
    return false;
  }

  const nowTime = now.getTime();
  const afterStart =
    snapshot.promoValidFrom === null ||
    nowTime >= snapshot.promoValidFrom.getTime();
  const beforeEnd =
    snapshot.promoValidUntil === null ||
    nowTime <= snapshot.promoValidUntil.getTime();

  return afterStart && beforeEnd;
}

export function getEffectivePrice(
  snapshot: PriceSnapshot,
  now: Date = new Date(),
): EffectivePrice | null {
  if (
    !snapshot.isEstimated &&
    isPromoActive(snapshot, now) &&
    snapshot.promoPrice !== null
  ) {
    return {
      price: snapshot.promoPrice,
      isPromo: true,
      isEstimated: false,
    };
  }

  if (snapshot.regularPrice !== null) {
    const fellBackFromExpiredPromo =
      snapshot.promoPrice !== null &&
      snapshot.promoValidUntil !== null &&
      now.getTime() > snapshot.promoValidUntil.getTime();

    return {
      price: snapshot.regularPrice,
      isPromo: false,
      isEstimated: snapshot.isEstimated || fellBackFromExpiredPromo,
    };
  }

  return null;
}

export function getUnitPrice(
  effectivePrice: number,
  unitQuantity: number | null,
): number | null {
  if (unitQuantity === null || unitQuantity <= 0) {
    return null;
  }

  return Math.round((effectivePrice / unitQuantity) * 100) / 100;
}
