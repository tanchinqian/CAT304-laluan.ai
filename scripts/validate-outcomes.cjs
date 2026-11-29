const { chromium, expect } = require("@playwright/test");
const fs = require("node:fs/promises");
delete process.env.CATALOGUE_PATH;
const D = require("../services/api/src/domain");

function contrast(a, b) {
  const luminance = (colour) =>
    colour
      .match(/[\d.]+/g)
      .slice(0, 3)
      .map((x) => Number(x) / 255)
      .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
      .reduce((sum, value, i) => sum + value * [0.2126, 0.7152, 0.0722][i], 0);
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

(async () => {
  const browser = await chromium.launch({
    channel: "msedge",
    headless: true,
    timeout: 15000,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1365, height: 900 },
    });
    const errors = [];
    let writes = 0;
    page.on("pageerror", (error) => errors.push(error.message));
    const saved = ["CCA101", "CCA102", "CCA103", "CCA201", "CCA202", "CKC113"];
    const s = D.initial();
    s.profile = {
      programme: "US6481004",
      year: "2",
      careerId: "software",
      courses: saved,
    };
    Object.assign(s, {
      recommendations: [],
      activityChecks: {},
      analysisStatus: "Course-to-skill mappings are awaiting review.",
    });
    await page.route("**/api/**", async (route) => {
      if (route.request().method() !== "GET") writes++;
      const pathname = new URL(route.request().url()).pathname;
      const data = pathname.endsWith("/config")
        ? { authRequired: false, geminiConfigured: false }
        : pathname.endsWith("/catalogue")
          ? D.catalog
          : s;
      await route.fulfill({ json: data });
    });
    await page.goto(process.env.BROWSER_TEST_URL || "http://localhost:5173");
    async function openReview() {
      await page
        .getByRole("navigation", { name: "Workspace sections" })
        .getByRole("button", { name: "Skill-Gap Analysis", exact: true })
        .click();
      await page
        .getByText("Review saved course outcomes", { exact: true })
        .click();
    }
    await openReview();
    const select = page.getByRole("combobox", {
      name: "Course to review",
      exact: true,
    });
    const content = page.locator(".outcome-content");
    await expect(select.locator("option")).toHaveCount(6);
    await expect(content).toHaveCount(1);
    for (const id of saved) {
      const course = D.itemById(id);
      await select.selectOption(id);
      await expect(content.getByRole("heading", { level: 3 })).toHaveText(
        `${id} — ${course.name}`,
      );
      await expect(content.locator(".outcome-list li")).toHaveText(
        course.outcomes,
      );
      await expect(content.locator(".course-description p")).toHaveText(
        course.description,
      );
      await expect(content.locator(".source")).toHaveText(
        `Source: ${course.source}`,
      );
      expect((await content.boundingBox()).height).toBeLessThanOrEqual(342);
      expect(await content.evaluate((node) => node.scrollTop)).toBe(0);
    }
    await content.focus();
    await page.keyboard.press("End");
    await expect
      .poll(() => content.evaluate((node) => node.scrollTop))
      .toBeGreaterThan(0);
    await select.selectOption(saved[0]);
    await expect(content.getByRole("heading", { level: 3 })).toContainText(
      saved[0],
    );
    expect(await content.evaluate((node) => node.scrollTop)).toBe(0);
    const colours = await page
      .locator(".analysis-metadata")
      .evaluate((node) => {
        const panel = getComputedStyle(node.closest(".panel"));
        const control = getComputedStyle(
          document.querySelector(".outcome-toolbar select"),
        );
        return {
          border: panel.borderTopColor,
          borderStyle: panel.borderTopStyle,
          borderWidth: panel.borderTopWidth,
          surface: panel.backgroundColor,
          controlBorder: control.borderTopColor,
          controlBackground: control.backgroundColor,
        };
      });
    expect(colours.borderStyle).toBe("solid");
    expect(parseFloat(colours.borderWidth)).toBeGreaterThan(0);
    expect(colours.border).not.toBe(colours.surface);
    expect(
      contrast(colours.controlBorder, colours.controlBackground),
    ).toBeGreaterThanOrEqual(3);
    await fs.mkdir("tmp/validation", { recursive: true });
    await page.screenshot({
      path: "tmp/validation/outcomes-review-desktop.png",
      fullPage: true,
      animations: "disabled",
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await select.selectOption(saved.at(-1));
    await expect(content).toHaveCount(1);
    expect((await content.boundingBox()).height).toBeLessThanOrEqual(322);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: "tmp/validation/outcomes-review-mobile.png",
      fullPage: true,
      animations: "disabled",
    });
    s.profile.courses = [];
    await page.setViewportSize({ width: 1365, height: 900 });
    await page.reload();
    await openReview();
    await expect(
      page.getByText("Select completed courses on Academic Profile.", {
        exact: true,
      }),
    ).toBeVisible();
    await expect(content).toHaveCount(0);
    expect(writes).toBe(0);
    expect(errors).toEqual([]);
    console.log(
      "PASS: six real courses reviewed one at a time, exact CLO/source text retained, bounded scrolling, keyboard access, scroll reset, empty state, mobile width, visible panel borders and control border contrast >=3:1. Mock API only.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error.stack);
  process.exitCode = 1;
});
