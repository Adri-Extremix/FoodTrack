const MERCADONA_IMGIX_HOSTS = new Set([
  "prod-mercadona.imgix.net",
  "mercadona.imgix.net",
]);

const prefetchedZoomUrls = new Set<string>();

/**
 * Returns a higher-resolution image URL for the product lightbox when the CDN
 * supports lossless resizing (e.g. Mercadona Imgix thumbnails at 300x300 -> 800x800).
 * Falls back to the original URL for all other hosts or malformed strings.
 */
export function getZoomImageUrl(imageUrl: string, size = 800): string {
  try {
    const parsed = new URL(imageUrl);
    if (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      MERCADONA_IMGIX_HOSTS.has(parsed.hostname)
    ) {
      if (!parsed.searchParams.has("fit")) {
        parsed.searchParams.set("fit", "crop");
      }
      parsed.searchParams.set("h", String(size));
      parsed.searchParams.set("w", String(size));
      return parsed.toString();
    }
    return imageUrl;
  } catch {
    return imageUrl;
  }
}

/**
 * Warms the browser cache for the high-resolution zoom variant on pointer-down,
 * skipping URLs that already match the thumbnail or were already prefetched.
 */
export function prefetchZoomImage(imageUrl: string, size = 800): void {
  if (typeof window === "undefined" || typeof window.Image === "undefined") {
    return;
  }
  const zoomUrl = getZoomImageUrl(imageUrl, size);
  if (zoomUrl === imageUrl || prefetchedZoomUrls.has(zoomUrl)) {
    return;
  }
  prefetchedZoomUrls.add(zoomUrl);
  const img = new window.Image();
  img.src = zoomUrl;
}
