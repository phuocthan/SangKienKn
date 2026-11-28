import { expect, test } from "@playwright/test";

// 28/11/2026 shell: grouped sidebar on desktop; on phones a bottom bar with four
// destinations plus "Thêm", the page title in a sticky header and no sideways scroll.
for (const role of ["teacher", "student"] as const) {
  test(`${role} shell groups the sidebar and keeps four phone destinations plus more`, async ({
    page,
  }) => {
    await page.goto("/");
    await page
      .getByRole("button", {
        name: role === "teacher" ? "Vào nhanh Giáo viên" : "Vào nhanh Học sinh",
      })
      .click();
    const nav = page.getByRole("navigation", { name: "Điều hướng chính" });
    await expect(nav).toBeVisible();
    const groups =
      role === "teacher" ? ["Lớp", "Nội dung", "Quản lý"] : ["Học", "Lớp"];
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(nav.locator(".nav-group")).toHaveText(groups);
    await expect(nav.getByRole("button", { name: "Thêm mục" })).toBeHidden();
    await expect(page.locator(".topbar-page-icon")).toBeVisible();
    await expect(
      page.locator(".workspace-topbar").getByRole("heading", { level: 1 }),
    ).toBeVisible();

    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 900 });
      const visible = nav.locator("button.nav-item:visible");
      await expect(visible).toHaveCount(5);
      await expect(visible.last()).toHaveAccessibleName("Thêm mục");
      const header = page.locator(".workspace-topbar");
      await expect(header.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(
        header.getByRole("group", { name: "Thao tác tài khoản" }),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - innerWidth,
        ),
      ).toBeLessThanOrEqual(0);
    }

    const more = nav.getByRole("button", { name: "Thêm mục" });
    await more.click();
    await expect(more).toHaveAttribute("aria-expanded", "true");
    const groupsButton = nav.getByRole("button", {
      name: "Hoạt động nhóm",
      exact: true,
    });
    await expect(groupsButton).toBeVisible();
    await groupsButton.click();
    await expect(more).toHaveAttribute("aria-expanded", "false");
    await expect(more).toHaveClass(/active/);
  });
}
