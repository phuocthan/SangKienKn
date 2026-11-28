
import { test, expect } from "@playwright/test";

const accounts = {
  teacher: { email: "giaovien@greenedu.nk", password: "GreenEdu123!" },
  student: { email: "levels@greenedu.test", password: "LevelsTest123!" },
  admin: { email: "admin@greenedu.test", password: "AdminTest123!" },
};


test("student wrong-answer badges are white on red circles and stay in place when practice is selected", async ({
  page,
}, info) => {
  const login = await page.request.post("/api/auth/login", {
    data: accounts.student,
  });
  expect(login.ok()).toBeTruthy();
  // Only the GET presentation fixture is changed; no study progress/database writes.
  await page.route("**/api/classrooms", async (route) => {
    const response = await route.fetch();
    const classrooms = await response.json();
    classrooms[0].chapters[0].openCorrections = 103;
    await route.fulfill({ response, json: classrooms });
  });
  await page.goto("/");
  const practice = page
    .getByRole("navigation", { name: "Điều hướng chính" })
    .getByRole("button", { name: "Sổ tay sửa sai", exact: true });
  const badge = practice.locator(".nav-count");
  for (const viewport of [
    { width: 320, height: 640 },
    { width: 390, height: 844 },
    { width: 1440, height: 1000 },
  ]) {
    await page.setViewportSize(viewport);
    await expect(badge).toHaveText("103");
    for (const element of [badge]) {
      await expect(element).toHaveCSS("color", "rgb(255, 255, 255)");
      await expect(element).toHaveCSS("background-color", "rgb(198, 40, 40)");
      await expect(element).toHaveCSS("border-radius", "50%");
      const box = (await element.boundingBox())!;
      expect(box.width).toBeCloseTo(box.height, 0);
    }
    const before = (await badge.boundingBox())!;
    await practice.click();
    await expect(practice).toHaveAttribute("aria-current", "page");
    if (viewport.width < 1100) {
      const after = (await badge.boundingBox())!;
      expect(after.x).toBeCloseTo(before.x, 0);
      expect(after.y).toBeCloseTo(before.y, 0);
    }

    await page.screenshot({
      path: `.local/navbar-full-badge-${info.project.name}-${viewport.width}.png`,
    });
    await page.getByRole("navigation").getByRole("button").first().click();
  }
});
