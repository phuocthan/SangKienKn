import { test, expect } from "@playwright/test";
import { navigateTo } from "./navigation";

test("teacher renames a student account, then deletes it only after typing its email", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop", "Desktop covers the dialog once.");
  expect(
    (
      await page.request.post("/api/auth/login", {
        data: { email: "giaovien@greenedu.nk", password: "GreenEdu123!" },
      })
    ).ok(),
  ).toBeTruthy();
  const c = await (
    await page.request.post("/api/classrooms", {
      data: { name: "Lớp xóa tài khoản", subject: "Vật lý", grade: "11" },
    })
  ).json();
  let email = `xoa-${Date.now()}@greenedu.nk`;
  const added = await page.request.post(`/api/classrooms/${c.id}/students`, {
    data: { name: "Em Sẽ Xóa", email, password: "TamThoi123!" },
  });
  expect(added.ok(), await added.text()).toBeTruthy();
  await page.goto("/");
  await page.getByLabel("Chọn lớp học").selectOption(c.id);
  await navigateTo(page, { name: "Quản lý lớp", exact: true });
  await page.getByRole("button", { name: "Sửa tên, tài khoản · Em Sẽ Xóa" }).click();
  const edit = page.getByRole("dialog");
  await edit.getByLabel("Tên hiển thị").fill("Em Đã Đổi");
  const renamed = email.replace("xoa-", "doi-");
  await edit.getByLabel("Tài khoản đăng nhập (email)").fill(renamed);
  await edit.screenshot({ path: "test-results/student-edit.png" });
  await edit.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(edit).toHaveCount(0);
  await expect(page.getByText(renamed)).toBeVisible();
  email = renamed;
  await page.getByRole("button", { name: "Xóa tài khoản · Em Đã Đổi" }).click();
  const dialog = page.getByRole("dialog");
  const confirm = dialog.getByRole("button", { name: "Xóa vĩnh viễn" });
  await expect(confirm).toBeDisabled();
  await dialog.getByLabel(/để xác nhận/).fill(email);
  await dialog.screenshot({ path: "test-results/student-delete.png" });
  await confirm.click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText(email)).toHaveCount(0);
  expect(
    (
      await page.request.post("/api/auth/login", {
        data: { email, password: "TamThoi123!" },
      })
    ).status(),
  ).toBe(401);
});
