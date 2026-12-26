// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { usePathname } from "next/navigation";
import DashboardSidebar from "@/app/dashboard/_components/DashboardSidebar";

describe("DashboardSidebar", () => {
  it("marks the matching nested dashboard route active", () => {
    vi.mocked(usePathname).mockReturnValue("/dashboard/credentials/123");

    const { getAllByRole } = renderSidebar();
    const credentialLinks = getAllByRole("link", {
      name: /Văn bằng đã phát hành/,
    });
    const overviewLinks = getAllByRole("link", { name: /Tổng quan/ });

    expect(credentialLinks).toHaveLength(2);
    expect(
      credentialLinks.every((link) =>
        /bg-indigo-(50|600)/.test(link.className),
      ),
    ).toBe(true);
    expect(
      overviewLinks.every((link) => !/bg-indigo-(50|600)/.test(link.className)),
    ).toBe(true);
  });
});

function renderSidebar() {
  return render(
    <DashboardSidebar
      counts={{ credentials: 3, keys: 2, signatures: 4 }}
      canManageApiKeys
    />,
  );
}
