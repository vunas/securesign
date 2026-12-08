import { NextRequest, NextResponse } from "next/server";
import { getInternalApiUrl } from "@/lib/server/api-url";

function getSafeReturnPath(request: NextRequest): string {
  const returnPath = request.nextUrl.searchParams.get("next");
  if (!returnPath || !returnPath.startsWith("/") || returnPath.startsWith("//")) {
    return "/dashboard";
  }

  const destination = new URL(returnPath, request.url);
  return destination.origin === request.nextUrl.origin
    ? `${destination.pathname}${destination.search}${destination.hash}`
    : "/dashboard";
}

function redirectToLogin(request: NextRequest): NextResponse {
  const response = NextResponse.redirect(
    new URL("/login?session=expired", request.url),
  );
  response.cookies.delete("access_token");
  response.cookies.delete("refresh_token");
  return response;
}

async function refreshAccessCookie(
  request: NextRequest,
): Promise<string[] | null> {
  const refreshToken = request.cookies.get("refresh_token")?.value;
  if (!refreshToken) return null;

  const upstream = await fetch(`${getInternalApiUrl()}/auth/refresh`, {
    method: "POST",
    headers: { cookie: `refresh_token=${refreshToken}` },
    cache: "no-store",
  });
  const setCookies = upstream.headers.getSetCookie();
  const accessTokenCookie = setCookies.filter((cookie) =>
    cookie.startsWith("access_token="),
  );
  if (!upstream.ok || accessTokenCookie.length === 0) return null;
  return accessTokenCookie;
}

function attachAccessCookie(
  response: NextResponse,
  cookies: string[],
): NextResponse {
  for (const cookie of cookies) {
    response.headers.append("set-cookie", cookie);
  }
  return response;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const refreshedCookies = await refreshAccessCookie(request);
  if (!refreshedCookies) {
    const response = NextResponse.json(
      { detail: "Refresh token không hợp lệ hoặc đã hết hạn." },
      { status: 401 },
    );
    response.cookies.delete("access_token");
    response.cookies.delete("refresh_token");
    return response;
  }

  return attachAccessCookie(
    NextResponse.json({ message: "Token refreshed" }),
    refreshedCookies,
  );
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const refreshedCookies = await refreshAccessCookie(request);
  if (!refreshedCookies) return redirectToLogin(request);

  const response = NextResponse.redirect(
    new URL(getSafeReturnPath(request), request.url),
  );
  return attachAccessCookie(response, refreshedCookies);
}
