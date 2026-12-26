// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchAPI, fetchAPIResponse } from "@/lib/api";
import { showAlert } from "@/lib/swal";

vi.mock("@/lib/swal", () => ({
  showAlert: vi.fn(),
  showToast: vi.fn(),
}));

const jsonResponse = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });

describe("API session handling", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
    localStorage.clear();
  });

  it("refreshes once and retries a request that receives 401", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ detail: "expired" }, 401))
      .mockResolvedValueOnce(jsonResponse({ message: "refreshed" }))
      .mockResolvedValueOnce(jsonResponse({ username: "demo" }));

    await expect(fetchAPI("/auth/me")).resolves.toEqual({ username: "demo" });

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "/auth/me",
      "/session/refresh",
      "/auth/me",
    ]);
  });

  it("does not recursively refresh a login request", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValueOnce(jsonResponse({ detail: "invalid" }, 401));

    await expect(fetchAPI("/auth/login")).rejects.toThrow("invalid");

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(showAlert).toHaveBeenCalledTimes(1);
  });

  it("shares one refresh request between concurrent 401 responses", async () => {
    const fetchMock = vi.mocked(fetch);
    let markRefreshStarted!: () => void;
    let finishRefresh!: (response: Response) => void;
    const refreshStarted = new Promise<void>((resolve) => {
      markRefreshStarted = resolve;
    });
    const refreshResponse = new Promise<Response>((resolve) => {
      finishRefresh = resolve;
    });

    fetchMock.mockImplementation(async (input) => {
      const url = String(input);
      if (url === "/session/refresh") {
        markRefreshStarted();
        return refreshResponse;
      }
      if (url === "/resource/a" || url === "/resource/b") {
        const alreadyRetried = fetchMock.mock.calls.filter(
          ([calledUrl]) => calledUrl === url,
        ).length > 1;
        return alreadyRetried
          ? jsonResponse({ ok: true })
          : jsonResponse({ detail: "expired" }, 401);
      }
      throw new Error(`Unexpected request: ${url}`);
    });

    const results = Promise.all([
      fetchAPI("/resource/a"),
      fetchAPI("/resource/b"),
    ]);
    await refreshStarted;
    finishRefresh(jsonResponse({ message: "refreshed" }));

    await expect(results).resolves.toEqual([{ ok: true }, { ok: true }]);
    expect(
      fetchMock.mock.calls.filter(([url]) => url === "/session/refresh"),
    ).toHaveLength(1);
  });

  it("logs out after refresh failure without showing an expiry alert", async () => {
    const sessionExpired = vi.fn();
    window.addEventListener("securesign:session-expired", sessionExpired);
    const fetchMock = vi.mocked(fetch);
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ detail: "expired" }, 401))
      .mockResolvedValueOnce(jsonResponse({ detail: "refresh expired" }, 401))
      .mockResolvedValueOnce(jsonResponse({ message: "logged out" }));

    await expect(fetchAPI("/auth/me")).rejects.toThrow("Phiên đăng nhập hết hạn");

    expect(sessionExpired).toHaveBeenCalledTimes(1);
    expect(showAlert).not.toHaveBeenCalled();
    window.removeEventListener("securesign:session-expired", sessionExpired);
  });

  it("returns PDF responses as blobs", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response("%PDF", {
        headers: { "content-type": "application/pdf" },
      }),
    );

    const result = await fetchAPI<Blob>("/credentials/1/pdf");

    expect(result).toBeInstanceOf(Blob);
    expect(result).toMatchObject({ size: 4, type: "application/pdf" });
  });

  it("returns the retried response through the response-level helper", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(jsonResponse({}, 401))
      .mockResolvedValueOnce(jsonResponse({}))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    const response = await fetchAPIResponse("/resource");

    expect(response.status).toBe(204);
  });
});
