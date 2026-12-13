import { afterEach, describe, expect, it, vi } from "vitest";
import { createCollectorHttpClient } from "./http";

describe("createCollectorHttpClient", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends default headers and returns parsed JSON on 200", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const client = createCollectorHttpClient({
      label: "Test API",
      headers: { "User-Agent": "TestAgent/1.0" },
      retryBaseDelayMs: 0,
    });

    const data = await client.fetchJson<{ ok: boolean }>("https://example.com/items");

    expect(data).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith("https://example.com/items", {
      headers: { "User-Agent": "TestAgent/1.0" },
    });
  });

  it("retries transient 401/403/429 responses up to maxRetries", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 401 }))
      .mockResolvedValueOnce(new Response("", { status: 429 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ items: [1, 2] }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const client = createCollectorHttpClient({
      label: "Test API",
      maxRetries: 2,
      retryBaseDelayMs: 0,
    });

    const data = await client.fetchJson<{ items: number[] }>(
      "https://example.com/items",
    );

    expect(data).toEqual({ items: [1, 2] });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("throws descriptive error without retrying non-transient failures", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response("Server error", { status: 500 }));
    vi.stubGlobal("fetch", fetchMock);

    const client = createCollectorHttpClient({
      label: "Test API",
      maxRetries: 2,
      retryBaseDelayMs: 0,
    });

    await expect(
      client.fetchJson("https://example.com/fail"),
    ).rejects.toThrow("Test API request failed (500): https://example.com/fail");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
