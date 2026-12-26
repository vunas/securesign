import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET, POST } from "@/app/session/refresh/route";

vi.mock("@/lib/server/api-url", () => ({
  getInternalApiUrl: () => "http://backend.test",
}));

const upstreamResponse = (status: number, cookies: string[] = []) => {
  const headers = new Headers({ "content-type": "application/json" });
  for (const cookie of cookies) headers.append("set-cookie", cookie);
  return new Response(JSON.stringify({ message: "ok" }), { status, headers });
};

describe("session refresh route", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  it("forwards the refreshed access cookie and refresh token to the backend", async () => {
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValueOnce(
      upstreamResponse(200, [
        "access_token=new-access; HttpOnly; Path=/; SameSite=Lax",
      ]),
    );

    const response = await POST(
      new NextRequest("https://securesign.test/session/refresh", {
        method: "POST",
        headers: { cookie: "refresh_token=valid-refresh" },
      }),
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "http://backend.test/auth/refresh",
      expect.objectContaining({
        method: "POST",
        headers: { cookie: "refresh_token=valid-refresh" },
      }),
    );
    expect(response.status).toBe(200);
    expect(response.headers.getSetCookie()).toContain(
      "access_token=new-access; HttpOnly; Path=/; SameSite=Lax",
    );
  });

  it("clears both cookies when the backend rejects the refresh token", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(upstreamResponse(401));

    const response = await POST(
      new NextRequest("https://securesign.test/session/refresh", {
        method: "POST",
        headers: { cookie: "refresh_token=expired" },
      }),
    );
    const setCookies = response.headers.getSetCookie();

    expect(response.status).toBe(401);
    expect(setCookies).toHaveLength(2);
    expect(
      setCookies.every((cookie) =>
        /Max-Age=0|Expires=Thu, 01 Jan 1970/i.test(cookie),
      ),
    ).toBe(true);
  });

  it("redirects to the requested same-origin path after a successful refresh", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      upstreamResponse(200, [
        "access_token=new-access; HttpOnly; Path=/; SameSite=Lax",
      ]),
    );

    const response = await GET(
      new NextRequest(
        "https://securesign.test/session/refresh?next=%2Fdashboard%2Fcredentials",
        { headers: { cookie: "refresh_token=valid-refresh" } },
      ),
    );

    expect(response.headers.get("location")).toBe(
      "https://securesign.test/dashboard/credentials",
    );
  });

  it("rejects an external redirect target", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      upstreamResponse(200, [
        "access_token=new-access; HttpOnly; Path=/; SameSite=Lax",
      ]),
    );

    const response = await GET(
      new NextRequest(
        "https://securesign.test/session/refresh?next=https%3A%2F%2Fevil.test",
        { headers: { cookie: "refresh_token=valid-refresh" } },
      ),
    );

    expect(response.headers.get("location")).toBe(
      "https://securesign.test/dashboard",
    );
  });
});
