import { navigateTo } from "./navigation";
import { expect, test } from "@playwright/test";


test("teacher chapter and roster lists use compact, readable rows", async ({
  page,
}) => {
  await page.request.post("/api/auth/login", {
    data: { email: "giaovien@greenedu.nk", password: "GreenEdu123!" },
  });
  await page.setViewportSize({ width: 1900, height: 1000 });
  await page.goto("/");
  await navigateTo(page, { name: "Chương học", exact: true });
  const chapters = page.locator(".chapter-list .chapter-row");
  await expect(chapters.first()).toBeVisible();
  if ((await chapters.count()) > 1) {
    const first = (await chapters.nth(0).boundingBox())!;
    const second = (await chapters.nth(1).boundingBox())!;
    expect(Math.abs(first.y - second.y)).toBeLessThan(2);
    // The compact content now has a separate row for chapter exam access.
    const access = (await chapters
      .first()
      .locator(".class-chapter-access")
      .boundingBox())!;
    expect(first.height - access.height).toBeLessThan(145);
  }
  await expect(
    page.getByRole("heading", { name: "Quản lý chương" }),
  ).toHaveCSS("font-size", "22px");
  await expect(
    page.getByRole("heading", { name: "Chương học", level: 1 }),
  ).toHaveCSS("font-family", /Be Vietnam Pro/);
  await navigateTo(page, { name: "Học sinh", exact: true });
  const studentRow = page.locator(".roster-card tbody tr").first();
  await expect(studentRow).toBeVisible();
  expect((await studentRow.boundingBox())!.height).toBeLessThan(100);
  await page.screenshot({
    path: ".local/workspace-density-desktop.png",
    fullPage: true,
  });
});
