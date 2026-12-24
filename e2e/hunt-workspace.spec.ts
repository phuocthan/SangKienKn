import { test, expect } from "@playwright/test";
import { navigateTo } from "./navigation";

test("teacher reward workspace reopens an expired paper and closes an active paper using the same server state as its dialog", async ({
  page,
}, info) => {
  expect(
    (
      await page.request.post("/api/auth/login", {
        data: { email: "giaovien@greenedu.nk", password: "GreenEdu123!" },
      })
    ).ok(),
  ).toBe(true);
  let open = false,
    forced = true;
  await page.route("**/api/learning/exam-runs/forced/retake", (route) => {
    forced = false;
    return route.fulfill({ json: { ok: true } });
  });
  await page.route(
    "**/api/classrooms/learning-class/learning",
    async (route) => {
      const response = await route.fetch();
      const data = await response.json();
      const ch = data.chapters.find(
        (c: { id: string }) => c.id === "learning-ch1",
      );
      ch.examAllowed = true;
      ch.hunt = {
        title: "Đề thưởng đã tải",
        hasQuestions: true,
        uploadedAt: Date.now() - 3600000,
        startsAt: Date.now() - 600000,
        closesAt: Date.now() + (open ? 600000 : -1000),
        preparationMinutes: 0,
        durationMinutes: 20,
        tabLimit: 4,
        open,
      };
      const run = {
        kind: "hunt",
        title: "Săn thưởng · Chương ôn I · Đề 1",
        deadlineAt: Date.now(),
        warnings: 0,
      };
      data.runs = [
        {
          ...run,
          id: "timed",
          studentName: "Em đã nộp",
          status: "submitted",
          score: 9.5,
          elapsedMs: 754000,
        },
        {
          ...run,
          id: "active",
          studentName: "Em đang làm",
          status: "active",
          score: null,
          elapsedMs: null,
        },
        ...(forced
          ? [
              {
                ...run,
                id: "forced",
                studentName: "Em bị nộp",
                status: "submitted",
                score: 2.8,
                warnings: 3,
                elapsedMs: 400000,
                canRetake: true,
              },
            ]
          : []),
      ];
      await route.fulfill({ response, json: data });
    },
  );
  await page.goto("/");
  await page.getByLabel("Chọn lớp học").selectOption("learning-class");
  await navigateTo(page, { name: "Săn thưởng", exact: true });
  await expect(
    page.getByText(
      "Em đã nộp · Đã nộp · 9,5 / 10 · Làm trong 12 phút 34 giây · 0 lần rời tab",
    ),
  ).toBeVisible();
  await expect(page.getByText(/Em đang làm · Đang làm/)).not.toContainText(
    "Làm trong",
  );
  await expect(page.getByRole("button", { name: "Cho làm lại" })).toHaveCount(1);
  await page.getByRole("button", { name: "Cho làm lại" }).click();
  const retake = page.getByRole("dialog", { name: "Cho làm lại bài săn thưởng" });
  await expect(retake).toContainText("Em bị nộp (2,8 điểm)");
  await page.screenshot({ path: info.outputPath("retake.png") });
  await retake.getByRole("button", { name: "Xóa và cho làm lại" }).click();
  await expect(page.getByText("Em bị nộp làm lại được.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Cho làm lại" })).toHaveCount(0);
  const row = page
    .locator(".learning-row")
    .filter({ has: page.getByText("Chương ôn I", { exact: true }) })
    .first();
  await row.getByRole("button", { name: "Mở săn thưởng", exact: true }).click();
  const reopen = page.getByRole("dialog", {
    name: "Mở săn thưởng",
    exact: true,
  });
  await expect(reopen).toBeVisible();
  await expect(
    reopen.getByRole("checkbox", { name: /Sử dụng bộ đề đã tải trước đó/ }),
  ).toBeChecked();
  await reopen.getByRole("button", { name: "Đóng", exact: true }).click();
  open = true;
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await row
    .getByRole("button", { name: "Khóa săn thưởng", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Khóa săn thưởng", exact: true }),
  ).toBeVisible();
});
