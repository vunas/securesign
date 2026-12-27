import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "@/proxy";

describe("route protection proxy", () => {
  it("redirects anonymous requests and preserves their destination", () => {
    const response = proxy(
      new NextRequest(
        "https://securesign.test/dashboard/credentials?status=issued",
      ),
    );

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "https://securesign.test/login?next=%2Fdashboard%2Fcredentials%3Fstatus%3Dissued",
    );
  });

  it("allows a protected route when either session cookie is present", () => {
    const response = proxy(
      new NextRequest("https://securesign.test/dashboard", {
        headers: { cookie: "refresh_token=refresh-value" },
      }),
    );

    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("does not redirect a public route", () => {
    const response = proxy(new NextRequest("https://securesign.test/verify"));

    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});
