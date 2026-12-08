import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getInternalApiUrl } from "@/lib/server/api-url";
import type { DashboardData } from "./types";

/**
 * React.cache() đảm bảo nếu cả layout.tsx và page.tsx cùng gọi hàm này
 * trong một chu kỳ render, Next.js chỉ gửi đúng 1 HTTP request tới backend.
 */
const getDashboardSummaryResult = cache(async () => {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get("access_token")?.value;
  const hasRefreshToken = Boolean(cookieStore.get("refresh_token")?.value);
  if (!accessToken) {
    return { data: null, shouldRefresh: hasRefreshToken };
  }

  const response = await fetch(
    `${getInternalApiUrl()}/dashboard-api/summary`,
    {
      headers: { cookie: `access_token=${accessToken}` },
      cache: "no-store",
    },
  );

  if (response.status === 401) {
    return { data: null, shouldRefresh: hasRefreshToken };
  }
  if (!response.ok) {
    throw new Error(`Không thể tải Dashboard (HTTP ${response.status}).`);
  }

  return {
    data: (await response.json()) as DashboardData,
    shouldRefresh: false,
  };
});

export async function getDashboardSummary(
  returnPath?: string,
): Promise<DashboardData | null> {
  const result = await getDashboardSummaryResult();
  if (result.shouldRefresh && returnPath) {
    redirect(`/session/refresh?next=${encodeURIComponent(returnPath)}`);
  }
  return result.data;
}
