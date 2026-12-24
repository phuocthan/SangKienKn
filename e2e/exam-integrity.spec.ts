import { test, expect } from "@playwright/test";
import { navigateTo } from "./navigation";

// 18/12/2026: watermark, full screen gate, one question at a time and the
// teacher's suspicion report on Thi thử.
test("mock exam integrity: full screen, watermark, no going back, report", async ({
  page,
  browser,
}, info) => {
  test.skip(info.project.name !== "desktop", "Desktop covers the room once.");
  expect(
    (
      await page.request.post("/api/auth/login", {
        data: { email: "giaovien@greenedu.nk", password: "GreenEdu123!" },
      })
    ).ok(),
  ).toBeTruthy();
  const c = await (
    await page.request.post("/api/classrooms", {
      data: { name: "Lớp trung thực", subject: "Vật lý", grade: "11" },
    })
  ).json();
  const chapter = await (
    await page.request.post(`/api/classrooms/${c.id}/chapters`, {
      data: { title: "Dao động" },
    })
  ).json();
  await page.request.post(`/api/classrooms/${c.id}/memberships`, {
    data: { email: "hocsinh@greenedu.nk" },
  });
  const question = (text: string, choices: string[]) => ({
    chapterId: chapter.id,
    question: {
      text,
      lesson: "Dao động điều hòa",
      choices,
      correctIndex: 0,
      explanation: "Đọc từ phương trình.",
    },
  });
  const created = await page.request.post(`/api/classrooms/${c.id}/mock-exams`, {
    data: {
      title: "Thi thử trung thực",
      durationMinutes: 20,
      integrity: {
        shuffleChoices: true,
        sequential: true,
        fullscreen: true,
        drawCount: 2,
      },
      questions: [
        question("Biên độ của x = 4cos(2t)?", ["4 cm", "2 cm", "8 cm", "1 cm"]),
        question("Tần số góc của x = 4cos(2t)?", ["2 rad/s", "4 rad/s", "8 rad/s", "1 rad/s"]),
        question("Pha ban đầu của x = 4cos(2t)?", ["0", "π", "π/2", "-π/2"]),
      ],
    },
  });
  expect(created.status()).toBe(201);

  const context = await browser.newContext({ ...info.project.use });
  try {
    const student = await context.newPage();
    await student.request.post("/api/auth/login", {
      data: { email: "hocsinh@greenedu.nk", password: "GreenEdu123!" },
    });
    await student.goto("/");
    await student.getByLabel("Chọn lớp học").selectOption(c.id);
    await navigateTo(student, { name: "Ôn tập", exact: true });
    await student.getByRole("tab", { name: "Thi thử", exact: true }).click();
    await expect(student.getByText("2 câu").first()).toBeVisible();
    await student.getByRole("button", { name: "Bắt đầu thi thử" }).click();

    const gate = student.getByRole("dialog", {
      name: "Làm bài ở chế độ toàn màn hình",
    });
    await expect(gate).toBeVisible();
    await gate.getByRole("button", { name: "Vào toàn màn hình" }).click();
    await expect(gate).toBeHidden();
    await expect(student.locator(".exam-watermark span").first()).toContainText(
      "hocsinh@greenedu.nk",
    );
    // Question numbers cannot be used to jump around.
    await expect(student.getByRole("button", { name: "Đến câu 2" })).toBeDisabled();
    await expect(student.getByRole("button", { name: "Câu trước" })).toHaveCount(0);
    await student
      .locator(".question-card")
      .getByRole("button", { name: /^A / })
      .click();
    await student.getByRole("button", { name: "Câu tiếp theo" }).click();
    await expect(student.locator(".question-card .eyebrow")).toContainText("CÂU 2/2");
    await expect(student.getByText("Đây là câu cuối")).toBeVisible();

    await student.evaluate(() => document.exitFullscreen());
    await expect(gate).toBeVisible();
    await gate.getByRole("button", { name: "Vào toàn màn hình" }).click();

    student.once("dialog", (dialog) => void dialog.accept());
    await student.getByRole("button", { name: "Nộp bài" }).click();
    await expect(student.getByText("KẾT QUẢ THI THỬ")).toBeVisible();
    await expect(gate).toHaveCount(0);
  } finally {
    await context.close();
  }

  await page.goto("/");
  await page.getByLabel("Chọn lớp học").selectOption(c.id);
  await navigateTo(page, { name: "Ôn tập", exact: true });
  await page.getByRole("tab", { name: "Thi thử", exact: true }).click();
  await page.getByRole("button", { name: "Xem kết quả" }).first().click();
  const table = page.locator(".mock-results-table");
  await expect(table.getByRole("columnheader", { name: "Thời gian làm" })).toBeVisible();
  await expect(table.locator("tbody tr").first()).toContainText(/\d+ giây/);
  // The table fits, so "Xem bài" needs no sideways scrolling.
  expect(await table.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({ path: "test-results/mock-results.png" });
  const loaded = page.waitForResponse((r) => r.url().endsWith("/integrity-report"));
  await page.getByRole("button", { name: "Báo cáo nghi vấn" }).click();
  // One real exit; the browser's "Nộp bài?" box adds none.
  expect((await (await loaded).json()).rows[0].fullscreenExits).toBe(1);
  await expect(page.getByText("bài đã nộp")).toBeVisible();
  await page.getByLabel("Hiện cả bài không có dấu hiệu").check();
  await expect(page.locator(".integrity-report tbody tr")).toHaveCount(1);
  // An exit seconds before submitting is not a sign.
  await expect(page.locator(".integrity-flags")).toHaveCount(0);
  await page.getByRole("button", { name: "Chi tiết" }).click();
  await expect(
    page.locator(".integrity-question-table:not(.integrity-kind-table) tbody tr"),
  ).toHaveCount(2);
  await expect(page.locator(".integrity-kind-table")).toContainText("Trắc nghiệm");
  await page
    .locator(".integrity-report")
    .screenshot({ path: "test-results/integrity-report.png" });
});

test("online exam integrity: gate, sequential room and teacher report", async ({
  page,
  browser,
}, info) => {
  test.skip(info.project.name !== "desktop", "Desktop covers the room once.");
  expect(
    (
      await page.request.post("/api/auth/login", {
        data: { email: "giaovien@greenedu.nk", password: "GreenEdu123!" },
      })
    ).ok(),
  ).toBeTruthy();
  const created = await page.request.post(
    "/api/classrooms/learning-class/exams",
    {
      data: {
        title: `Online trung thực ${Date.now()}`,
        delivery: "online",
        preparationMinutes: 0,
        durationMinutes: 10,
        chapterIds: ["learning-ch1"],
        questionCount: 2,
        tabLimit: 4,
        integrity: {
          shuffleChoices: true,
          sequential: true,
          fullscreen: true,
          drawCount: null,
        },
        requestId: crypto.randomUUID(),
      },
    },
  );
  expect(created.ok()).toBeTruthy();
  const id = (await created.json()).id as string;
  expect(
    (await page.request.post(`/api/learning/exams/${id}/open`, { data: {} })).ok(),
  ).toBeTruthy();

  const context = await browser.newContext({ ...info.project.use });
  try {
    const student = await context.newPage();
    await student.request.post("/api/auth/login", {
      data: { email: "learning@greenedu.test", password: "LearningTest123!" },
    });
    await student.goto("/");
    const invitation = student
      .getByRole("dialog")
      .filter({ hasText: "Có kiểm tra online từ giáo viên" });
    await expect(invitation).toBeVisible();
    await invitation
      .getByRole("button", { name: "Vào làm kiểm tra", exact: true })
      .click();
    const gate = student.getByRole("dialog", {
      name: "Làm bài ở chế độ toàn màn hình",
    });
    await expect(gate).toBeVisible();
    await gate.getByRole("button", { name: "Vào toàn màn hình" }).click();
    await expect(gate).toBeHidden();
    await expect(student.locator(".exam-watermark span").first()).toContainText(
      "learning@greenedu.test",
    );
    await expect(student.getByRole("button", { name: "Đến câu 2" })).toBeDisabled();
    await student
      .locator(".question-card")
      .getByRole("button", { name: /^A / })
      .click();
    await student.getByRole("button", { name: "Câu tiếp theo" }).click();
    await expect(student.locator(".question-card .eyebrow")).toContainText(
      "CÂU 2/2",
    );
    await expect(student.locator(".info-panel")).toContainText("Rời tab 0/");
    student.once("dialog", (dialog) => void dialog.accept());
    await student.getByRole("button", { name: "Nộp bài" }).click();
    await expect(student.locator(".exam-room")).toContainText("Đã hoàn thành");
  } finally {
    await context.close();
  }
  await page.goto("/");
  await page.getByLabel("Chọn lớp học").selectOption("learning-class");
  await navigateTo(page, { name: "Kiểm tra", exact: true });
  const group = page.locator(`[data-exam-id="${id}"]`);
  await group.getByText("Học sinh tham gia & bài nộp").click();
  await expect(group.locator(".online-exam-result")).toContainText(
    /Đã nộp · .* \/ 10 · Làm trong (\d+ phút )?\d+ giây · 0 lần rời tab/,
  );
  await group.getByRole("button", { name: "Báo cáo nghi vấn" }).click();
  const report = page.getByRole("dialog", { name: /Báo cáo nghi vấn/ });
  await expect(report).toContainText("1 bài đã nộp");
});

test("mock exam form draws a number of questions from each part", async ({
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
  const c = await (
    await page.request.post("/api/classrooms", {
      data: { name: "Lớp rút theo phần", subject: "Vật lý", grade: "12" },
    })
  ).json();
  await page.request.post(`/api/classrooms/${c.id}/chapters`, {
    data: { title: "Dao động" },
  });
  const header =
    "Bài học,Câu hỏi,A,B,C,D,Đáp án,Lời giải,Chủ đề,Loại câu hỏi";
  const rows = [
    ...Array.from(
      { length: 6 },
      (_, i) =>
        `Bài 1,Câu nhiều phương án số ${i + 1}?,${i},${i + 10},${i + 20},${i + 30},A,Giải thích ${i}.,,Trắc nghiệm`,
    ),
    ...Array.from(
      { length: 4 },
      (_, i) =>
        `Bài 1,Câu đúng sai số ${i + 1}.,Ý a ${i},Ý b ${i},Ý c ${i},Ý d ${i},Đ S Đ S,Giải thích ${i}.,,Đúng/sai`,
    ),
    ...Array.from(
      { length: 2 },
      (_, i) =>
        `Bài 1,Câu trả lời ngắn số ${i + 1}?,,,,,${i + 3},Giải thích ${i}.,,Trả lời ngắn`,
    ),
  ];
  await page.goto("/");
  await page.getByLabel("Chọn lớp học").selectOption(c.id);
  await navigateTo(page, { name: "Ôn tập", exact: true });
  await page.getByRole("tab", { name: "Thi thử", exact: true }).click();
  await page.getByRole("button", { name: "Tạo bài thi thử" }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Tên bài thi thử").fill("Thi thử rút theo phần");
  await expect(form).toContainText("Tải đề lên để chọn số câu rút ở mỗi phần.");
  await form.getByLabel("File đề (.docx hoặc .csv)").setInputFiles({
    name: "de.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("﻿" + [header, ...rows].join("\r\n") + "\r\n"),
  });
  await form
    .getByLabel("Mỗi em một đề: rút ngẫu nhiên số câu theo từng phần")
    .check();
  await expect(form.getByLabel("Số câu rút ở Phần I · Nhiều phương án")).toHaveValue("3");
  await expect(form.getByLabel("Số câu rút ở Phần II · Đúng/Sai")).toHaveValue("2");
  await expect(form.getByLabel("Số câu rút ở Phần III · Trả lời ngắn")).toHaveValue("1");
  await form.getByLabel("Số câu rút ở Phần I · Nhiều phương án").fill("4");
  await expect(form).toContainText("Mỗi em làm 7/12 câu");
  await form.locator(".integrity-fields").scrollIntoViewIfNeeded();
  await form
    .locator(".integrity-fields")
    .screenshot({ path: "test-results/integrity-fields.png" });
  // The browser itself refuses more than the part holds.
  await expect(
    form.getByLabel("Số câu rút ở Phần II · Đúng/Sai"),
  ).toHaveAttribute("max", "4");
  await form.getByRole("button", { name: "Lưu bài thi thử" }).click();
  await expect(form).toHaveCount(0);
  await expect(page.getByText("7 câu").first()).toBeVisible();
});

test("hunt form offers the integrity options and the chapter has a report", async ({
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
  const c = await (
    await page.request.post("/api/classrooms", {
      data: { name: "Lớp săn trung thực", subject: "Vật lý", grade: "11" },
    })
  ).json();
  await page.request.post(`/api/classrooms/${c.id}/chapters`, {
    data: { title: "Chương săn" },
  });
  await page.goto("/");
  await page.getByLabel("Chọn lớp học").selectOption(c.id);
  await navigateTo(page, { name: "Săn thưởng", exact: true });
  await page.getByRole("button", { name: "Mở săn thưởng", exact: true }).click();
  const form = page.getByRole("dialog");
  await expect(form.getByText("Hạn chế gian lận")).toBeVisible();
  const header = "Bài học,Câu hỏi,A,B,C,D,Đáp án,Lời giải,Chủ đề,Loại câu hỏi";
  const rows = Array.from(
    { length: 6 },
    (_, i) =>
      `Bài 1,Câu săn số ${i + 1}?,${i},${i + 10},${i + 20},${i + 30},A,Giải thích ${i}.,,Trắc nghiệm`,
  );
  await form.getByLabel("File đề (.docx hoặc .csv)").first().setInputFiles({
    name: "san.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("\uFEFF" + [header, ...rows].join("\r\n") + "\r\n"),
  });
  await form
    .getByLabel("Mỗi em một đề: rút ngẫu nhiên số câu theo từng phần")
    .check();
  await expect(form.getByLabel("Số câu rút ở Phần I · Nhiều phương án")).toHaveValue("3");
  await form.getByRole("button", { name: "Mở săn thưởng" }).click();
  await expect(form).toHaveCount(0);
  const saved = await (
    await page.request.get(`/api/classrooms/${c.id}/learning`)
  ).json();
  expect(saved.chapters[0].hunt.integrity.drawCounts).toEqual({
    "multiple-choice": 3,
  });
  await page.getByRole("button", { name: "Báo cáo nghi vấn" }).click();
  const report = page.getByRole("dialog");
  await expect(report).toContainText("0 bài đã nộp");
  const papers = report.getByRole("group", { name: "Chọn đề săn thưởng" });
  await expect(papers.getByRole("button")).toHaveText([
    "Đề 1Chưa có bài nộp",
    "Đề 2Chưa tải đề",
    "Đề 3Chưa tải đề",
  ]);
  await papers.getByRole("button", { name: /Đề 2/ }).click();
  await expect(report).toContainText("Chưa có em nào nộp Đề 2");

  // Papers are read one at a time and the signs stay inside the window.
  const row = (id: string, name: string, slot: number, weight: number) => ({
    runId: id,
    studentName: name,
    paperTitle: `Săn thưởng · Chương săn · Đề ${slot}`,
    status: "submitted",
    score: 8.8,
    correctCount: 22,
    total: 25,
    durationSeconds: 1005,
    medianAnswerSeconds: 26,
    practiceAnswers: 310,
    practiceAccuracy: 0.93,
    historyCount: 3,
    historyAverage: 7.4,
    tabWarnings: weight ? 3 : 0,
    fullscreenExits: 0,
    device: "Chrome · Windows",
    level: weight >= 4 ? "high" : weight ? "watch" : "ok",
    weight,
    flags: weight
      ? [
          { code: "tabs", group: "leave", weight: 2, label: "Rời tab 3 lần, bị tự nộp" },
          {
            code: "burst",
            group: "speed",
            weight: weight - 2,
            label: "Dừng 4,5 phút rồi điền liền 9 câu trong 30 giây",
          },
        ]
      : [],
    askAbout: [],
    details: [
      { text: "Tính chu kì dao động", correct: true, classRate: 0.3, seconds: 11, kind: "short-answer", tooFast: true },
    ],
    timeLimitSeconds: 2700,
    kinds: [
      { kind: "multiple-choice", total: 16, correct: 14, classRate: 0.72, seconds: 24, classSeconds: 31, expectedSeconds: 73, tooFast: 0 },
      { kind: "true-false", total: 3, correct: 3, classRate: 0.4, seconds: 26, classSeconds: 118, expectedSeconds: 219, tooFast: 2 },
      { kind: "short-answer", total: 6, correct: 5, classRate: 0.45, seconds: 13, classSeconds: 84, expectedSeconds: 146, tooFast: 4 },
    ],
  });
  await page.route("**/hunt-integrity-report", (route) =>
    route.fulfill({
      json: {
        classMedianSeconds: 1005,
        hasTiming: true,
        settings: {},
        rows: [
          row("a", "2 Duyên", 1, 2),
          row("b", "5 Giang", 1, 0),
          row("c", "34 Thịnh", 2, 4),
        ],
      },
    }),
  );
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Báo cáo nghi vấn" }).click();
  await expect(papers.getByRole("button").first()).toHaveText(
    "Đề 12 bài nộp · 1 nghi vấn",
  );
  await expect(report.locator("tbody tr")).toHaveCount(1);
  await expect(report.locator("tbody")).toContainText("2 Duyên");
  await papers.getByRole("button", { name: /Đề 2/ }).click();
  await expect(report.locator("tbody")).toContainText("34 Thịnh");
  await expect(report.locator("tbody")).not.toContainText("2 Duyên");
  await expect(report.locator("tbody")).toContainText(
    "Rời bài làm · Tốc độ trả lời",
  );
  await report.getByRole("button", { name: "Chi tiết" }).click();
  await expect(report).toContainText("Có thể do em làm ra nháp rồi điền một lượt.");
  await expect(report).toContainText("37% của 45 phút");
  await expect(
    report.locator(".integrity-kind-table tbody tr").nth(1),
  ).toContainText("Đúng/Sai3/3 (100%)40%26 giây");
  await expect(report).toContainText("11 giây · quá nhanh");
  await report.getByText("Cách tính mức nghi vấn").click();
  await expect(report.locator(".integrity-groups section")).toHaveCount(4);
  await page.screenshot({ path: info.outputPath("report-help.png"), fullPage: true });
  await report.getByText("Cách tính mức nghi vấn").click();
  for (const [width, height] of [
    [1280, 720],
    [1536, 730],
    [1707, 795],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    expect(
      await report.evaluate((dialog) =>
        [dialog, ...dialog.querySelectorAll(".mock-results-table")].every(
          (el) => el.scrollWidth <= el.clientWidth + 1,
        ),
      ),
    ).toBe(true);
    await page.screenshot({ path: info.outputPath(`report-${width}.png`) });
    await report
      .locator(".integrity-details")
      .screenshot({ path: info.outputPath(`details-${width}.png`) });
  }
});
