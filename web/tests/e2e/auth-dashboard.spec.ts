import { expect, test } from "@playwright/test";

test("signs in and loads the dashboard from the server session", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Đăng nhập" }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(
    page.getByRole("heading", { name: "Không gian quản trị tổ chức" }),
  ).toBeVisible();
  await expect(page.getByText("demo", { exact: true })).toBeVisible();
});

test("redirects anonymous users to login with the original dashboard URL", async ({
  page,
}) => {
  await page.goto("/dashboard/credentials?status=issued");

  await expect(page).toHaveURL(/\/login\?/);
  const destination = new URL(page.url()).searchParams.get("next");
  expect(destination).toBe("/dashboard/credentials?status=issued");
});

test("refreshes an expired access cookie and returns to the requested page", async ({
  page,
  context,
}) => {
  await context.addCookies([
    {
      name: "access_token",
      value: "expired-access",
      domain: "localhost",
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
    },
    {
      name: "refresh_token",
      value: "e2e-refresh",
      domain: "localhost",
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);

  await page.goto("/dashboard/credentials");

  await expect(page).toHaveURL(/\/dashboard\/credentials$/);
  await expect(
    page.getByRole("heading", { name: "Danh sách văn bằng đã phát hành" }),
  ).toBeVisible();
  await expect(page.getByText("demo", { exact: true })).toBeVisible();
  await expect(context.cookies()).resolves.toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        name: "access_token",
        value: "e2e-refreshed",
      }),
    ]),
  );
});

test("shows only the route-specific skeleton while dashboard data is loading", async ({
  page,
  request,
}) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);

  await request.post("http://127.0.0.1:8124/__test__/dashboard-delay", {
    data: { delayMs: 700 },
  });
  await page.getByRole("link", { name: "Văn bằng đã phát hành" }).click();

  await expect(page.getByLabel("Đang tải danh sách dữ liệu")).toBeVisible();
  await expect(page.getByLabel("Đang tải biểu đồ thống kê")).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Danh sách văn bằng đã phát hành" }),
  ).toBeVisible();
});
