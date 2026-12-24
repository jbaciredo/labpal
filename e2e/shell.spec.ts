import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const colorTokens: Record<string, string> = {
  "--color-background": "#F5F7F9",
  "--color-surface": "#FFFFFF",
  "--color-border-subtle": "#E2E7EC",
  "--color-border-control": "#C9D2DA",
  "--color-text": "#0F1B2D",
  "--color-text-secondary": "#556170",
  "--color-text-secondary-strong": "#3B4757",
  "--color-accent": "#0E7C7B",
  "--color-accent-blue": "#1D5FBF",
  "--color-accent-purple": "#6D3FC0",
  "--color-done": "#15803D",
  "--color-warning-bg": "#FEF3C7",
  "--color-warning-text": "#8A4B08",
  "--color-warning-panel": "#FFFBEB",
  "--color-info-bg": "#EEF4FB",
  "--color-info-text": "#1D4F91",
  "--color-calc-bg": "#F5F1FD",
  "--color-calc-text": "#4C2A99",
  "--color-alarm": "#C2410C",
  "--color-disabled-bg": "#C7D3D3",
  "--color-disabled-text": "#2F3B47",
  "--color-switch-track-off": "#8A96A3",
};

const displayFont = "Space Grotesk Variable";
const bodyFont = "Inter Variable";

function toRgb(hex: string): string {
  const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
  return `rgb(${channels.join(", ")})`;
}

async function setGlovesMode(page: Page, enabled: boolean) {
  const toggle = page.getByRole("switch", { name: "Modo guantes" });
  if ((await toggle.getAttribute("aria-checked")) !== String(enabled)) await toggle.click();
}

// The shell has no body copy yet, so the tests that need some add their own.
async function addBodyText(page: Page) {
  await page.evaluate(() => {
    const paragraph = document.createElement("p");
    paragraph.id = "sample-text";
    paragraph.textContent = "Sample body text 0123456789";
    document.body.append(paragraph);
  });
}

// True once a web font of that family has actually been downloaded and parsed.
async function isFontLoaded(page: Page, family: string): Promise<boolean> {
  return page.evaluate(async (name) => {
    await document.fonts.ready;
    return [...document.fonts].some(
      (face) => face.family.replaceAll('"', "") === name && face.status === "loaded",
    );
  }, family);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("exposes every color token with its exact value", async ({ page }) => {
  // Colors are compared as rendered, because the CSS minifier may shorten the hex notation.
  const actual = await page.evaluate((names) => {
    const probe = document.createElement("div");
    document.body.append(probe);
    const rootStyle = getComputedStyle(document.documentElement);

    return Object.fromEntries(
      names.map((name) => {
        if (!rootStyle.getPropertyValue(name)) return [name, "missing"];
        probe.style.color = `var(${name})`;
        return [name, getComputedStyle(probe).color];
      }),
    );
  }, Object.keys(colorTokens));

  const expected = Object.fromEntries(
    Object.entries(colorTokens).map(([name, hex]) => [name, toRgb(hex)]),
  );
  expect(actual).toEqual(expected);
});

test("title uses Space Grotesk at weight 600–700", async ({ page }) => {
  const title = page.getByRole("heading", { level: 1, name: "LabPal" });

  await expect(title).toHaveCSS("font-family", new RegExp(`^"${displayFont}"`));
  expect(await isFontLoaded(page, displayFont)).toBe(true);

  const weight = Number(await title.evaluate((element) => getComputedStyle(element).fontWeight));
  expect(weight).toBeGreaterThanOrEqual(600);
  expect(weight).toBeLessThanOrEqual(700);
});

test("body text uses Inter", async ({ page }) => {
  await addBodyText(page);

  await expect(page.locator("#sample-text")).toHaveCSS("font-family", new RegExp(`^"${bodyFont}"`));
  expect(await isFontLoaded(page, bodyFont)).toBe(true);
});

test("fonts are served from the same origin", async ({ page, baseURL }) => {
  const fontUrls: string[] = [];
  page.on("request", (request) => {
    if (request.resourceType() === "font") fontUrls.push(request.url());
  });

  await page.reload();
  await addBodyText(page);
  expect(await isFontLoaded(page, displayFont)).toBe(true);
  expect(await isFontLoaded(page, bodyFont)).toBe(true);

  expect(fontUrls.length).toBeGreaterThanOrEqual(2);
  const appOrigin = new URL(baseURL!).origin;
  expect(fontUrls.filter((url) => new URL(url).origin !== appOrigin)).toEqual([]);
});

test("digits are tabular", async ({ page }) => {
  const widths = await page.evaluate(async (family) => {
    await document.fonts.load(`700 48px "${family}"`, "18");

    return ["111", "888"].map((digits) => {
      const span = document.createElement("span");
      span.textContent = digits;
      span.style.font = `700 48px "${family}"`;
      // The font shorthand resets numeric variants, so inherit the page setting again.
      span.style.fontVariantNumeric = "inherit";
      document.body.append(span);
      return span.getBoundingClientRect().width;
    });
  }, displayFont);

  expect(await isFontLoaded(page, displayFont)).toBe(true);
  expect(widths[0]).toBeGreaterThan(0);
  expect(widths[0]).toBe(widths[1]);
});

test("header is 72px tall in normal mode", async ({ page }) => {
  await expect(page.getByRole("banner")).toHaveCSS("height", "72px");
});

test("title grows from 24px to 30px in gloves mode", async ({ page }) => {
  const title = page.getByRole("heading", { level: 1, name: "LabPal" });
  await expect(title).toHaveCSS("font-size", "24px");

  await setGlovesMode(page, true);
  await expect(title).toHaveCSS("font-size", "30px");
});

test("gloves mode resizes the header to 96px without reloading and back to 72px", async ({
  page,
}) => {
  const header = page.getByRole("banner");
  await page.evaluate(() => {
    document.body.dataset.marker = "same-document";
  });

  await setGlovesMode(page, true);
  await expect(header).toHaveCSS("height", "96px");

  await setGlovesMode(page, false);
  await expect(header).toHaveCSS("height", "72px");

  // A reload would have discarded the marker.
  await expect(page.locator("body")).toHaveAttribute("data-marker", "same-document");
});

test("header uses surface color over background color", async ({ page }) => {
  const header = page.getByRole("banner");

  await expect(header).toContainText("LabPal");
  await expect(header).toHaveCSS("background-color", toRgb(colorTokens["--color-surface"]));
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    toRgb(colorTokens["--color-background"]),
  );
  await expect(header.getByRole("heading")).toHaveCSS("color", toRgb(colorTokens["--color-text"]));
});

test("document language is Spanish", async ({ page }) => {
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
});

test("has no contrast violations in either mode", async ({ page }) => {
  for (const gloves of [false, true]) {
    await setGlovesMode(page, gloves);
    const results = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();

    expect(results.violations).toEqual([]);
    // Guards against a run that passes only because nothing was checked.
    expect(results.passes.map((rule) => rule.id)).toContain("color-contrast");
  }
});
