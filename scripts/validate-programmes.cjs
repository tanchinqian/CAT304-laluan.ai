const { chromium, expect } = require("@playwright/test");
const fs = require("node:fs/promises");
delete process.env.CATALOGUE_PATH;
const D = require("../services/api/src/domain");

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
    page.on("pageerror", (e) => errors.push(e.message));
    const s = D.initial();
    Object.assign(s, { recommendations: [], activityChecks: {} });
    await page.route("**/api/**", async (route) => {
      const pathname = new URL(route.request().url()).pathname;
      let data = s;
      if (pathname.endsWith("/config"))
        data = {
          authRequired: false,
          storage: "Fixture",
          geminiConfigured: false,
        };
      if (pathname.endsWith("/catalogue")) data = D.catalog;
      if (pathname.endsWith("/profile")) {
        s.profile = D.validateProfile(route.request().postDataJSON().profile);
        s.analysis = D.coverage(s);
        s.analysisStatus = D.mappingsPending(s)
          ? "Course-to-skill mappings are awaiting review. A readiness score is not available yet."
          : "Not run";
        s.revision++;
      }
      await route.fulfill({ json: data });
    });
    await page.goto(process.env.BROWSER_TEST_URL || "http://localhost:5173");
    const nav = page.getByRole("navigation", { name: "Workspace sections" });
    await nav
      .getByRole("button", { name: "Academic Profile", exact: true })
      .click();
    const programme = page.getByRole("combobox", {
      name: "Programme",
      exact: true,
    });
    await expect(programme.locator("option")).toHaveCount(4);
    await expect(page.locator(".course-list input")).toHaveCount(0);
    await programme.selectOption("US6481002");
    await expect(page.locator(".course-list input")).toHaveCount(34);
    const picker = page.locator(".course-picker");
    const trigger = picker.locator("summary");
    await expect(page.getByRole("checkbox", { name: /CCA101/ })).toBeHidden();
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("checkbox", { name: /CCA101/ })).toBeVisible();
    await page.getByRole("checkbox", { name: /CCA101/ }).check();
    await page.getByRole("checkbox", { name: /CKS121/ }).check();
    await page
      .getByLabel("Target career", { exact: true })
      .fill("Software developer (sample)");
    await programme.selectOption("US6481003");
    if (!(await picker.evaluate((x) => x.open))) await trigger.click();
    await expect(page.locator(".course-list input")).toHaveCount(28);
    await expect(page.getByRole("checkbox", { name: /CCA101/ })).toBeChecked();
    await expect(page.getByRole("checkbox", { name: /CKS121/ })).toHaveCount(0);
    await expect(page.getByRole("checkbox", { name: /CIC331/ })).toHaveCount(1);
    await expect(page.getByRole("checkbox", { name: /CNS341/ })).toHaveCount(0);
    await programme.selectOption("US6481004");
    if (!(await picker.evaluate((x) => x.open))) await trigger.click();
    await expect(page.locator(".course-list input")).toHaveCount(28);
    await expect(page.getByRole("checkbox", { name: /CNS341/ })).toHaveCount(1);
    await expect(page.getByRole("checkbox", { name: /CIC331/ })).toHaveCount(0);
    const search = page.getByRole("searchbox", {
      name: "Search course code or name",
    });
    await search.fill("no-such-course");
    await search.press("Enter");
    expect(s.revision).toBe(0);
    await expect(
      page.getByText("No courses found.", { exact: false }),
    ).toBeVisible();
    await search.fill("Networking");
    await expect(page.getByRole("checkbox", { name: /CCA203/ })).toHaveCount(1);
    await search.fill("");
    expect(
      await page
        .locator(".course-list")
        .evaluate((list) => list.scrollHeight > list.clientHeight),
    ).toBe(true);
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveText("1 course selected");
    await expect(picker).toHaveJSProperty("open", false);
    await page
      .getByRole("button", { name: "Save & analyse", exact: true })
      .click();
    await expect(
      page.getByText(
        "1 selected. Saving replaces your previous course selections.",
      ),
    ).toBeVisible();
    await page.reload();
    await nav
      .getByRole("button", { name: "Academic Profile", exact: true })
      .click();
    await expect(programme).toHaveValue("US6481004");
    await expect(
      page.getByRole("checkbox", { name: /CCA101/, includeHidden: true }),
    ).toBeChecked();
    await expect(page.getByRole("checkbox", { name: /CCA101/ })).toBeHidden();
    await fs.mkdir("tmp/validation", { recursive: true });
    await page.screenshot({
      path: "tmp/validation/usm-programmes-desktop.png",
      fullPage: true,
    });
    await trigger.click();
    await page.screenshot({
      path: "tmp/validation/usm-courses-open-desktop.png",
      fullPage: true,
    });
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
    await page.setViewportSize({ width: 390, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: "tmp/validation/usm-programmes-mobile.png",
      fullPage: true,
    });
    await trigger.click();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: "tmp/validation/usm-courses-open-mobile.png",
      fullPage: true,
    });
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Menu", exact: true }).click();
    await nav
      .getByRole("button", { name: "Skill-Gap Analysis", exact: true })
      .click();
    await expect(
      page.getByText(/Course-to-skill mappings are awaiting review/),
    ).toBeVisible();
    await expect(page.getByText(/0% coverage/)).toHaveCount(0);
    expect(errors).toEqual([]);
    console.log(
      "PASS: three programme lists, searchable bounded course dropdown, multi-selection, empty search, keyboard open/Escape, Done/focus, saved reload, pending mappings and mobile width. Mock API only.",
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
