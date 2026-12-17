import { test, expect } from "@playwright/test";
import { navigateTo } from "./navigation";

test("uploaded questions can be cleared at once before saving a mock paper", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop", "Desktop covers the form once.");
  expect(
    (
      await page.request.post("/api/auth/login", {
        data: { email: "giaovien@greenedu.nk", password: "GreenEdu123!" },
      })
    ).ok(),
  ).toBeTruthy();
  await page.goto("/");
  await page.getByLabel("Chọn lớp học").selectOption("learning-class");
  await navigateTo(page, { name: "Ôn tập", exact: true });
  await page.getByRole("tab", { name: "Thi thử", exact: true }).click();
  await page.getByRole("button", { name: "Tạo bài thi thử" }).click();
  const header = "Bài học,Câu hỏi,A,B,C,D,Đáp án,Lời giải,Chủ đề,Loại câu hỏi";
  const rows = Array.from(
    { length: 3 },
    (_, i) =>
      `Bài 1,Câu xóa hết ${i + 1}?,${i},${i + 10},${i + 20},${i + 30},A,Giải thích ${i}.,,Trắc nghiệm`,
  );
  await page.getByLabel("File đề (.docx hoặc .csv)").first().setInputFiles({
    name: "xoa.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("﻿" + [header, ...rows].join("\r\n") + "\r\n"),
  });
  await expect(page.getByText("3 câu đã chọn / tối đa 100")).toBeVisible();
  await page.locator(".uploaded-question-count").screenshot({ path: "test-results/upload-clear-all.png" });
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Xóa hết câu đã chọn" }).click();
  await expect(page.getByText("0 câu đã chọn / tối đa 100")).toBeVisible();
  await expect(page.getByRole("button", { name: "Xóa hết câu đã chọn" })).toHaveCount(0);
});
