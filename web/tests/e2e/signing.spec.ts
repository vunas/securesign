import { expect, test } from "@playwright/test";

test("signs a PDF and downloads it with the tracking record available", async ({
  page,
  context,
}) => {
  await context.addCookies([
    {
      name: "access_token",
      value: "e2e-access",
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
  await page.addInitScript(() => {
    Object.defineProperty(window, "Swal", {
      configurable: true,
      value: {
        fire: async (options: {
          text?: string;
          html?: { textContent: string | null };
        }) => {
          document.documentElement.dataset.e2eAlertMessage =
            options.html?.textContent ?? options.text ?? "";
          return { isConfirmed: true };
        },
        showLoading: () => undefined,
        close: () => undefined,
        mixin: () => ({ fire: () => undefined }),
      },
    });
  });
  await page.goto("/sign");

  await expect(
    page.getByRole("heading", { name: "Phát hành văn bằng số" }),
  ).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles({
    name: "certificate.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.7\nOriginal document"),
  });
  await page.getByLabel(/Họ tên người nhận/).fill("E2E Recipient");

  const submitButton = page.getByRole("button", {
    name: "Ký và phát hành văn bằng",
  });
  await expect(submitButton).toBeEnabled();
  const downloadPromise = page.waitForEvent("download");
  await submitButton.click();
  const download = await downloadPromise;

  expect(download.suggestedFilename()).toBe("certificate-signed.pdf");
  await expect(page.locator("html")).toHaveAttribute(
    "data-e2e-alert-message",
    /TRK-E2E-001/,
  );
});
