const DEFAULT_RETRY_STATUSES = [401, 403, 429] as const;

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface CollectorHttpClientOptions {
  label: string;
  headers?: Record<string, string>;
  maxRetries?: number;
  retryBaseDelayMs?: number;
  retryStatuses?: readonly number[];
}

export interface CollectorHttpClient {
  fetchJson<T>(url: string): Promise<T>;
}

export function createCollectorHttpClient(
  options: CollectorHttpClientOptions,
): CollectorHttpClient {
  const {
    label,
    headers = {},
    maxRetries = 2,
    retryBaseDelayMs = 3000,
    retryStatuses = DEFAULT_RETRY_STATUSES,
  } = options;
  const retryStatusSet = new Set(retryStatuses);

  return {
    async fetchJson<T>(url: string): Promise<T> {
      let attempt = 0;

      while (true) {
        const response = await fetch(url, { headers });

        if (response.ok) {
          return (await response.json()) as T;
        }

        if (retryStatusSet.has(response.status) && attempt < maxRetries) {
          attempt += 1;
          if (retryBaseDelayMs > 0) {
            await sleep(attempt * retryBaseDelayMs);
          }
          continue;
        }

        throw new Error(`${label} request failed (${response.status}): ${url}`);
      }
    },
  };
}
