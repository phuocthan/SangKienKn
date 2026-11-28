import type { Page } from "@playwright/test";

// Every destination is a direct menu entry since the 28/11/2026 layout. Older test
// names map onto the new entries; on phones, secondary entries sit behind "Thêm".
export async function navigateTo(
  page: Page,
  options: NonNullable<Parameters<Page["getByRole"]>[1]>,
) {
  const navigation = page.getByRole("navigation", { name: "Điều hướng chính" });
  await navigation.waitFor({ state: "visible" });
  const teacher =
    (await navigation
      .getByRole("button", { name: "Ngân hàng câu hỏi", exact: true })
      .count()) > 0;
  const aliases: Record<string, string> = {
    "Quản lý lớp": "Học sinh",
    "Lớp học của tôi": "Khu vườn của lớp",
    "Tiến độ học tập": "Khu vườn của lớp",
    "Xếp hạng chăm chỉ": "Khu vườn của lớp",
    "Hành trình của tôi": "Khu vườn của tôi",
    "Kiểm tra": teacher ? "Kiểm tra online" : "Kiểm tra",
    "Kiểm tra online": teacher ? "Kiểm tra online" : "Kiểm tra",
  };
  const name =
    typeof options.name === "string"
      ? (aliases[options.name] ?? options.name)
      : options.name;
  const target = navigation.getByRole("button", {
    ...options,
    name,
    exact: typeof name === "string" ? true : options.exact,
  });
  if (!(await target.isVisible())) {
    const more = navigation.locator("button.nav-more");
    if (
      (await more.isVisible()) &&
      (await more.getAttribute("aria-expanded")) !== "true"
    )
      await more.click();
    await target.waitFor({ state: "visible" });
  }
  await target.click();
}
