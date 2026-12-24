import { navigateTo } from "./navigation";
import { test, expect, type Page } from "@playwright/test";
import { strToU8, zipSync } from "fflate";
import { readFile } from "node:fs/promises";
import type { GroupActivity } from "../shared/group-activities";

async function teacherLogin(page: Page) {
  await page.goto("/");
  await page.getByLabel("Email", { exact: true }).fill("giaovien@greenedu.nk");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("GreenEdu123!");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("navigation")).toBeVisible();
}
async function post(page: Page, path: string, data: unknown) {
  const response = await page.request.post(`/api${path}`, { data });
  expect(response.ok()).toBeTruthy();
  return response.json();
}
async function studentLogin(page: Page, email: string) {
  await page.goto("/");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("TempPass123!");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page.getByLabel("Mật khẩu hiện tại").fill("TempPass123!");
  await page.getByLabel("Mật khẩu mới", { exact: true }).fill("OwnPass123!");
  await page.getByLabel("Nhập lại mật khẩu mới").fill("OwnPass123!");
  await page.getByRole("button", { name: "Lưu mật khẩu" }).click();
  await expect(page.getByRole("navigation")).toBeVisible();
}
async function openGroups(page: Page) {
  await navigateTo(page, { name: "Hoạt động nhóm", exact: true });
}

test("older server keeps representative first and blocks unsupported member submissions until updated", async ({
  page,
}) => {
  await page.request.post("/api/auth/login", {
    data: { email: "giaovien@greenedu.nk", password: "GreenEdu123!" },
  });
  // Keep random groups independent of students added by other suites.
  const { id: classroomId } = await post(page, "/classrooms", {
    name: `Lớp quyền nộp ${crypto.randomUUID().slice(0, 8)}`,
    subject: "Vật lý",
    grade: "10",
  });
  for (const email of [
    "hocsinh@greenedu.nk",
    "minhkhoi@greenedu.nk",
    "baongan@greenedu.nk",
  ]) {
    await post(page, `/classrooms/${classroomId}/memberships`, { email });
  }
  const response = await page.request.post(
    `/api/classrooms/${classroomId}/group-activities`,
    {
      data: {
        title: `Quyền nộp nhóm ${Date.now()}`,
        instructions: "Cùng hoàn thành sản phẩm",
        groupCount: 2,
        deadlineAt: Date.now() + 360000,
        requestId: crypto.randomUUID(),
      },
    },
  );
  expect(response.ok()).toBe(true);
  const activity: GroupActivity = await response.json();
  const group = activity.groups.find((entry) => entry.members.length === 2)!;
  const member = group.members.find(
    (entry) => entry.id !== group.representativeId,
  )!;
  const email: Record<string, string> = {
    "student-demo": "hocsinh@greenedu.nk",
    "student-2": "minhkhoi@greenedu.nk",
    "student-3": "baongan@greenedu.nk",
  };
  const endpoint = `**/api/group-activities/${activity.id}`;
  await page.route(endpoint, async (route) => {
    const data: GroupActivity = await (await route.fetch()).json();
    delete data.memberSubmissions;
    for (const entry of data.groups)
      entry.members.sort(
        (a, b) =>
          Number(a.id === entry.representativeId) -
          Number(b.id === entry.representativeId),
      );
    await route.fulfill({ json: data });
  });
  const loggedIn = await page.request.post("/api/auth/login", {
    data: { email: email[member.id], password: "GreenEdu123!" },
  });
  expect(loggedIn.ok()).toBe(true);
  await page.goto("/");
  await page.getByLabel("Chọn lớp học").selectOption(classroomId);
  await openGroups(page);
  await page
    .locator(".group-activity-card")
    .filter({ hasText: activity.title })
    .click();
  await page.getByRole("tab", { name: "Thành viên", exact: true }).click();
  await expect(page.locator(".group-members li").first()).toContainText(
    group.members.find((entry) => entry.id === group.representativeId)!.name,
  );
  await page.getByRole("tab", { name: "Bài nộp", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Nộp bài nhóm", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByText(
      "Quyền nộp cho tất cả thành viên đang chờ cập nhật hệ thống.",
      { exact: false },
    ),
  ).toBeVisible();
  await page.unroute(endpoint);
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(
    page.getByRole("button", { name: "Nộp bài nhóm", exact: true }),
  ).toBeVisible();
});

test("teacher changes representative to first; another member uploads and retries, then sends Canva and teacher sees history", async ({
  page,
  browser,
}, info) => {
  await teacherLogin(page);
  const stamp = `groups-${info.project.name}-${Date.now()}`;
  const classroom = await post(page, "/classrooms", {
    name: `Lớp ${stamp}`,
    subject: "Vật lý",
    grade: "10",
  });
  const students = [];
  for (let i = 1; i <= 3; i++) {
    const email = `${stamp}-${i}@example.test`;
    const response = await post(page, `/classrooms/${classroom.id}/students`, {
      name: `Học sinh nhóm ${i}`,
      email,
      password: "TempPass123!",
    });
    students.push({ ...response, email });
  }
  await page.reload();
  await page.getByLabel("Chọn lớp học").selectOption(classroom.id);
  await openGroups(page);
  await expect(page.getByText("Chưa có hoạt động nhóm")).toBeVisible();
  await page
    .getByRole("button", { name: "Tạo hoạt động", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Lớp học", { exact: true })).toHaveValue(
    `Lớp ${stamp}`,
  );
  await dialog.getByLabel("Tên hoạt động").fill("Thiết kế năng lượng xanh");
  await dialog
    .getByLabel("Yêu cầu hoạt động", { exact: true })
    .fill("Trình bày sản phẩm và báo cáo theo nhóm.");
  const requirement = Buffer.from(
    zipSync({
      "word/document.xml": strToU8(
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Yêu cầu Word: Làm mô hình tiết kiệm điện.</w:t></w:r></w:p></w:body></w:document>',
      ),
    }),
  );
  await dialog.getByLabel("File yêu cầu Word").setInputFiles({
    name: "Yêu cầu nhóm.docx",
    mimeType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: requirement,
  });
  await dialog.getByLabel("Số nhóm").fill("2");
  await dialog.getByRole("button", { name: "Tạo và chia nhóm" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator(".group-roster")).toHaveCount(2);
  await expect(page.locator(".group-word-text")).toContainText(
    "Làm mô hình tiết kiệm điện",
  );
  const requirementDownload = page.waitForEvent("download");
  await page.getByRole("link", { name: /Yêu cầu nhóm.docx/ }).click();
  const downloaded = await requirementDownload;
  expect(downloaded.suggestedFilename()).toBe("Yêu cầu nhóm.docx");
  expect(await readFile((await downloaded.path())!)).toEqual(requirement);
  const list = await page.request.get(
    `/api/classrooms/${classroom.id}/group-activities`,
  );
  const activityId = (await list.json()).activities[0].id;
  const response = await page.request.get(
    `/api/group-activities/${activityId}`,
  );
  const activity: GroupActivity = await response.json();
  const group = activity.groups.find((g) => g.members.length === 2)!;
  const nextId = group.members.find((m) => m.id !== group.representativeId)!.id;
  await page.getByRole("tab", { name: "Thành viên", exact: true }).click();
  await page.getByLabel(`Đại diện · Nhóm ${group.number}`).selectOption(nextId);
  await page
    .locator(".group-member-card")
    .filter({
      has: page.getByRole("heading", {
        name: `Nhóm ${group.number}`,
        exact: true,
      }),
    })
    .getByRole("button", { name: "Lưu đại diện" })
    .click();
  await expect(page.getByText("Đã cập nhật đại diện nhóm.")).toBeVisible();
  const representativeName = group.members.find(
    (member) => member.id === nextId,
  )!.name;
  const teacherGroup = page.locator(".group-member-card").filter({
    has: page.getByRole("heading", {
      name: `Nhóm ${group.number}`,
      exact: true,
    }),
  });
  await expect(teacherGroup.locator(".group-members li").first()).toContainText(
    representativeName,
  );
  const context = await browser.newContext(info.project.use);
  const student = await context.newPage();
  try {
    await studentLogin(
      student,
      students.find((s) => s.id === group.representativeId)!.email,
    );
    await openGroups(student);
    await student
      .locator(".group-activity-card")
      .filter({ hasText: "Thiết kế năng lượng xanh" })
      .click();
    await expect(student.locator(".group-roster")).toHaveCount(1);
    await student.getByRole("tab", { name: "Thành viên", exact: true }).click();
    await expect(student.locator(".group-members li").first()).toContainText(
      representativeName,
    );
    await student.getByRole("tab", { name: "Bài nộp", exact: true }).click();
    await expect(
      student.getByRole("button", { name: "Nộp bài nhóm" }),
    ).toBeVisible();
    const product = Buffer.from("%PDF-1.7\nSản phẩm nhóm\n%%EOF");
    await student.getByLabel("File sản phẩm").setInputFiles({
      name: "Mô hình xanh.pdf",
      mimeType: "application/pdf",
      buffer: product,
    });
    await student.getByLabel("Ghi chú").fill("Bản đầu tiên");
    await student.route(
      `**/api/group-activities/${activityId}/submissions`,
      async (route) => {
        const received = await route.fetch();
        expect(received.status()).toBe(201);
        await route.abort("failed");
        await student.unroute(
          `**/api/group-activities/${activityId}/submissions`,
        );
      },
      { times: 1 },
    );
    await student.getByRole("button", { name: "Nộp bài nhóm" }).click();
    await expect(student.locator(".group-roster .group-submission")).toHaveCount(1);
    await expect(
      student.locator(".group-submit-form").getByRole("alert"),
    ).toBeVisible();
    await student.getByRole("button", { name: "Nộp bài nhóm" }).click();
    await expect(student.getByText("Đã nhận bài nộp của nhóm.")).toBeVisible();
    await expect(student.locator(".group-roster .group-submission")).toHaveCount(1);
    await student.getByLabel("Hình thức nộp").selectOption("link");
    await student
      .getByLabel("Link sản phẩm")
      .fill("https://www.canva.com/design/greenedu-demo/view");
    await student.getByLabel("Ghi chú").fill("Bản Canva hoàn thiện");
    await student.getByRole("button", { name: "Nộp bài nhóm" }).click();
    await expect(student.locator(".group-roster .group-submission")).toHaveCount(2);
    await expect(student.locator(".group-roster .group-submission").first()).toContainText(
      "Lần 2 · Mới nhất",
    );
    await expect(
      student.getByRole("link", { name: /Mở sản phẩm/ }),
    ).toHaveAttribute("rel", "noopener noreferrer");
    await student.reload();
    await openGroups(student);
    await student.locator(".group-activity-card").click();
    await student.getByRole("tab", { name: "Bài nộp", exact: true }).click();
    await expect(student.locator(".group-roster .group-submission")).toHaveCount(2);
    await page.bringToFront();
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(page.locator(".group-roster .group-submission")).toHaveCount(2);
    await page.getByRole("tab", { name: "Bài nộp", exact: true }).click();
    const downloadEvent = page.waitForEvent("download");
    await page.getByRole("link", { name: /Mô hình xanh.pdf/ }).click();
    const file = await downloadEvent;
    expect(await readFile((await file.path())!)).toEqual(product);
    expect(
      await student.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBeTruthy();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBeTruthy();
  } finally {
    await context.close();
  }
});

test("expired activity hides student submission despite wrong device clock; teacher extension opens it again and is logged", async ({
  page,
  browser,
}, info) => {
  await teacherLogin(page);
  const stamp = `deadline-${info.project.name}-${Date.now()}`,
    email = `${stamp}@example.test`;
  const classroom = await post(page, "/classrooms", {
    name: `Lớp ${stamp}`,
    subject: "Lý",
    grade: "10",
  });
  await post(page, `/classrooms/${classroom.id}/students`, {
    name: "Đại diện hết hạn",
    email,
    password: "TempPass123!",
  });
  const activity: GroupActivity = await post(
    page,
    `/classrooms/${classroom.id}/group-activities`,
    {
      title: "Bài có hạn nộp",
      instructions: "Nộp link trình bày.",
      deadlineAt: Date.now() + 1500,
      groupCount: 1,
      requestId: crypto.randomUUID(),
    },
  );
  await page.reload();
  await page.getByLabel("Chọn lớp học").selectOption(classroom.id);
  await openGroups(page);
  await page.locator(".group-activity-card").click();
  const context = await browser.newContext(info.project.use);
  const student = await context.newPage();
  await student.addInitScript(() => {
    Date.now = () => 0;
  });
  try {
    await studentLogin(student, email);
    await openGroups(student);
    await student.locator(".group-activity-card").click();
    await student.getByRole("tab", { name: "Bài nộp", exact: true }).click();
    await expect(
      student.getByText(
        "Đã hết hạn nộp bài. Giáo viên cần gia hạn để nhóm nộp thêm.",
      ),
    ).toBeVisible();
    await student.getByRole("tab", { name: "Bài nộp", exact: true }).click();
    await expect(
      student.getByRole("button", { name: "Nộp bài nhóm" }),
    ).toHaveCount(0);
    await page.getByRole("button", { name: "Gia hạn nộp bài" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Lý do gia hạn").fill("Nhóm cần thêm thời gian");
    await dialog.getByRole("button", { name: "Lưu hạn mới" }).click();
    await expect(dialog).toHaveCount(0);
    await page.getByText("Lịch sử gia hạn (1)").click();
    await expect(page.locator(".group-extensions")).toContainText(
      "Nhóm cần thêm thời gian",
    );
    await student.bringToFront();
    await student.evaluate(() => window.dispatchEvent(new Event("focus")));
    await student.getByRole("tab", { name: "Bài nộp", exact: true }).click();
    await expect(
      student.getByRole("button", { name: "Nộp bài nhóm" }),
    ).toBeVisible();
    await student.getByLabel("Hình thức nộp").selectOption("link");
    await student
      .getByLabel("Link sản phẩm")
      .fill("https://www.canva.com/design/extended/view");
    await student.getByRole("button", { name: "Nộp bài nhóm" }).click();
    await expect(student.locator(".group-roster .group-submission")).toHaveCount(1);
    const response = await page.request.get(
      `/api/group-activities/${activity.id}`,
    );
    expect((await response.json()).extensions).toHaveLength(1);
  } finally {
    await context.close();
  }
});

test("teacher hands in for each group from the product tab, also after the deadline", async ({
  page,
}, info) => {
  await teacherLogin(page);
  const classroom = await post(page, "/classrooms", {
    name: `Lớp nộp thay ${info.project.name} ${Date.now()}`,
    subject: "Lý",
    grade: "10",
  });
  for (const email of ["hocsinh@greenedu.nk", "minhkhoi@greenedu.nk"])
    await post(page, `/classrooms/${classroom.id}/memberships`, { email });
  await post(page, `/classrooms/${classroom.id}/group-activities`, {
    title: "Mô hình nộp thay",
    instructions: "Nộp link trình bày.",
    deadlineAt: Date.now() + 1500,
    groupCount: 2,
    requestId: crypto.randomUUID(),
  });
  await page.reload();
  await page.getByLabel("Chọn lớp học").selectOption(classroom.id);
  await openGroups(page);
  await page.waitForTimeout(1500);
  await page.locator(".group-activity-card").click();
  await expect(page.getByText("giáo viên vẫn nộp thay được")).toBeVisible();
  await page.getByRole("tab", { name: "Bài nộp", exact: true }).click();
  const card = (n: number) =>
    page.locator(".group-roster").filter({ hasText: `Nhóm ${n}` });

  await page.getByRole("button", { name: "Nộp thay Nhóm 2" }).click();
  await expect(page.locator(".group-submit-form")).toHaveCount(1);
  await card(2).getByLabel("Hình thức nộp").selectOption("link");
  await card(2)
    .getByLabel("Link sản phẩm")
    .fill("https://www.canva.com/design/demo/view");
  await page.screenshot({ path: info.outputPath("submit-for.png") });
  await card(2).getByRole("button", { name: "Nộp thay nhóm" }).click();
  await expect(page.getByText("Đã nộp sản phẩm thay Nhóm 2.")).toBeVisible();
  await expect(card(2).locator(".group-submission")).toContainText(
    "(giáo viên nộp thay)",
  );
  await expect(card(1).locator(".group-submission")).toHaveCount(0);

  await page.getByRole("button", { name: "Nộp thay Nhóm 1" }).click();
  await card(1).getByLabel("File sản phẩm").setInputFiles({
    name: "san-pham.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.7\nSản phẩm\n%%EOF"),
  });
  await card(1).getByRole("button", { name: "Nộp thay nhóm" }).click();
  await expect(card(1).locator(".group-submission")).toContainText(
    "san-pham.pdf",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: info.outputPath("submitted.png") });
});
