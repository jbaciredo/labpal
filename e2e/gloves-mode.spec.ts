import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";

const white = "rgb(255, 255, 255)";
const accent = "rgb(14, 124, 123)";
const textColor = "rgb(15, 27, 45)";
const borderControl = "rgb(201, 210, 218)";
const trackOff = "rgb(138, 150, 163)";

const glovesSwitch = (page: Page) => page.getByRole("switch", { name: "Modo guantes" });

async function box(locator: Locator) {
  const bounds = await locator.boundingBox();
  if (!bounds) throw new Error("Element is not visible");
  return bounds;
}

// The switch changes width when its web font arrives, so sizes are compared only after that.
async function restingBox(page: Page) {
  await expect(glovesSwitch(page)).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  return box(glovesSwitch(page));
}

// Relative luminance and contrast ratio as defined by WCAG.
function contrastRatio(first: string, second: string): number {
  const luminance = (rgb: string) => {
    const [red, green, blue] = rgb
      .match(/\d+/g)!
      .map(Number)
      .map((value) => value / 255)
      .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

async function expectNoContrastViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();

  expect(results.violations).toEqual([]);
  // Guards against a run that passes only because nothing was checked.
  expect(results.passes.map((rule) => rule.id)).toContain("color-contrast");
}

const noticeText =
  "No se ha podido guardar el modo guantes en este dispositivo. El cambio durará hasta que cierres la app.";

// What is stored on the device, read without going through the app.
async function storedGlovesMode(page: Page): Promise<boolean | undefined> {
  return page.evaluate(
    () =>
      new Promise<boolean | undefined>((resolve, reject) => {
        const opening = indexedDB.open("labpal");
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const db = opening.result;
          const reading = db.transaction("preferences").objectStore("preferences").get("global");
          reading.onsuccess = () => {
            db.close();
            resolve(reading.result?.gloves_mode);
          };
        };
      }),
  );
}

// Makes every save fail from the next load on, until window.restoreSaving() is called.
async function breakSaving(page: Page) {
  await page.addInitScript(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("write failed");
    };
    Object.assign(window, {
      restoreSaving: () => {
        IDBObjectStore.prototype.put = put;
      },
    });
  });
  await page.reload();
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("header, title and switch have the sizes of each mode", async ({ page }) => {
  const header = page.getByRole("banner");
  const title = page.getByRole("heading", { level: 1 });
  const toggle = glovesSwitch(page);

  await expect(header).toHaveCSS("height", "72px");
  await expect(toggle).toHaveCSS("height", "48px");
  await expect(title).toHaveCSS("font-size", "24px");
  expect((await box(toggle)).width).toBeGreaterThanOrEqual(44);

  await toggle.click();

  await expect(header).toHaveCSS("height", "96px");
  await expect(toggle).toHaveCSS("height", "72px");
  await expect(title).toHaveCSS("font-size", "30px");
  expect((await box(toggle)).width).toBeGreaterThanOrEqual(64);
});

test("changes mode within 300 ms without reloading", async ({ page }) => {
  await expect(glovesSwitch(page)).toBeVisible();
  await page.evaluate(() => {
    document.body.dataset.marker = "same-document";
  });

  const elapsed = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const header = document.querySelector("header")!;
        const start = performance.now();
        document.querySelector<HTMLElement>('[role="switch"]')!.click();
        const check = () => {
          if (header.getBoundingClientRect().height === 96) resolve(performance.now() - start);
          else requestAnimationFrame(check);
        };
        requestAnimationFrame(check);
      }),
  );

  expect(elapsed).toBeLessThan(300);
  // A reload would have discarded the marker.
  await expect(page.locator("body")).toHaveAttribute("data-marker", "same-document");
});

test("works with the keyboard and keeps the focus", async ({ page }) => {
  const toggle = glovesSwitch(page);
  await expect(toggle).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(toggle).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(toggle).toBeChecked();
  await expect(toggle).toBeFocused();

  await page.keyboard.press("Space");
  await expect(toggle).not.toBeChecked();
  await expect(toggle).toBeFocused();
});

test("shows a visible focus ring in both modes", async ({ page }) => {
  const toggle = glovesSwitch(page);
  await expect(toggle).toBeVisible();
  await page.keyboard.press("Tab");

  for (const gloves of [false, true]) {
    if (gloves) await page.keyboard.press("Enter");
    await expect(toggle).toBeChecked({ checked: gloves });

    await expect(toggle).toHaveCSS("outline-style", "solid");
    const ring = await toggle.evaluate((element) => ({
      width: parseFloat(getComputedStyle(element).outlineWidth),
      color: getComputedStyle(element).outlineColor,
      background: getComputedStyle(element.closest("header")!).backgroundColor,
    }));
    expect(ring.width).toBeGreaterThanOrEqual(2);
    expect(contrastRatio(ring.color, ring.background)).toBeGreaterThanOrEqual(3);
  }
});

test("shrinks while pressed", async ({ page }) => {
  const toggle = glovesSwitch(page);
  const rest = await restingBox(page);
  await expect(toggle).toHaveCSS("transition-duration", "0.09s");

  await toggle.hover();
  await page.mouse.down();
  await expect.poll(async () => (await box(toggle)).width).toBeLessThan(rest.width);

  // Releasing outside the button cancels the tap, so the mode stays the same.
  await page.mouse.move(0, 400);
  await page.mouse.up();
  await expect.poll(async () => (await box(toggle)).width).toBe(rest.width);
});

test("does not animate with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const toggle = glovesSwitch(page);
  const rest = await restingBox(page);
  await expect(toggle).toHaveCSS("transition-duration", "0s");

  await toggle.hover();
  await page.mouse.down();
  // Waits longer than the press animation would take.
  await page.waitForTimeout(200);
  expect(await box(toggle)).toEqual(rest);

  await page.mouse.up();
  await expect(toggle).toBeChecked();
});

test("switch colors match each state", async ({ page }) => {
  const toggle = glovesSwitch(page);
  const track = toggle.locator('[data-part="track"]');
  const knob = toggle.locator('[data-part="knob"]');

  await expect(toggle).toHaveCSS("background-color", white);
  await expect(toggle).toHaveCSS("border-top-width", "1px");
  await expect(toggle).toHaveCSS("border-top-color", borderControl);
  await expect(toggle).toHaveCSS("color", textColor);
  await expect(toggle.locator("svg")).toHaveCSS("stroke", textColor);
  await expect(track).toHaveCSS("background-color", trackOff);
  await expect(knob).toHaveCSS("background-color", white);

  await toggle.click();

  await expect(toggle).toHaveCSS("background-color", accent);
  await expect(toggle).toHaveCSS("border-top-width", "0px");
  await expect(toggle).toHaveCSS("color", white);
  await expect(toggle.locator("svg")).toHaveCSS("stroke", white);
  await expect(track).toHaveCSS("background-color", white);
  await expect(knob).toHaveCSS("background-color", accent);
});

test("the knob changes side with the state", async ({ page }) => {
  const toggle = glovesSwitch(page);
  const knobOffset = async () => {
    const track = await box(toggle.locator('[data-part="track"]'));
    const knob = await box(toggle.locator('[data-part="knob"]'));
    return knob.x + knob.width / 2 - (track.x + track.width / 2);
  };

  expect(await knobOffset()).toBeLessThan(0);
  await toggle.click();
  await expect.poll(knobOffset).toBeGreaterThan(0);
});

test("has no contrast violations in either mode, with and without the notice", async ({ page }) => {
  await breakSaving(page);
  const toggle = glovesSwitch(page);
  const notice = page.getByRole("status");
  await expectNoContrastViolations(page);

  for (const gloves of [true, false, true]) {
    await toggle.click();
    await expect(toggle).toBeChecked({ checked: gloves });
    await expect(notice).toHaveText(noticeText);
    await expectNoContrastViolations(page);
  }

  await page.getByRole("button", { name: "Cerrar aviso" }).click();
  await expect(notice).toBeEmpty();
  await expectNoContrastViolations(page);
});

test("a fresh install opens in normal mode", async ({ page }) => {
  await expect(glovesSwitch(page)).not.toBeChecked();
  await expect(page.getByRole("banner")).toHaveCSS("height", "72px");
});

test("remembers the last choice after closing and reopening", async ({ page, context }) => {
  let current = page;
  for (const gloves of [true, false]) {
    await glovesSwitch(current).click();
    await expect.poll(() => storedGlovesMode(current)).toBe(gloves);

    await current.close();
    current = await context.newPage();
    await current.goto("/");

    await expect(glovesSwitch(current)).toBeChecked({ checked: gloves });
    await expect(current.getByRole("banner")).toHaveCSS("height", gloves ? "96px" : "72px");
  }
});

test("saves the choice while offline", async ({ page, context }) => {
  await expect(glovesSwitch(page)).toBeVisible();
  await context.setOffline(true);

  await glovesSwitch(page).click();

  await expect(glovesSwitch(page)).toBeChecked();
  await expect.poll(() => storedGlovesMode(page)).toBe(true);
  await expect(page.getByRole("status")).toBeEmpty();

  // Reopening needs the network until the app can be installed.
  await context.setOffline(false);
  await page.reload();
  await expect(glovesSwitch(page)).toBeChecked();
});

test("never shows the normal header when gloves mode was saved", async ({ page }) => {
  await glovesSwitch(page).click();
  await expect.poll(() => storedGlovesMode(page)).toBe(true);

  // Records every height the header has, from the moment it appears.
  await page.addInitScript(() => {
    const heights: number[] = [];
    Object.assign(window, { headerHeights: heights });
    const record = () => {
      const header = document.querySelector("header");
      if (header) heights.push(header.getBoundingClientRect().height);
    };
    new MutationObserver(record).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
    });
    const everyFrame = () => {
      record();
      requestAnimationFrame(everyFrame);
    };
    requestAnimationFrame(everyFrame);
  });
  await page.reload();
  await expect(glovesSwitch(page)).toBeChecked();

  const heights = await page.evaluate(
    () => (window as Window & { headerHeights?: number[] }).headerHeights!,
  );
  expect(heights.length).toBeGreaterThan(0);
  expect(new Set(heights)).toEqual(new Set([96]));
});

test("opens in normal mode when the database cannot be read", async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException("read failed");
    };
  });
  await page.reload();

  await expect(page.getByRole("banner")).toHaveCSS("height", "72px");
  await glovesSwitch(page).click();
  await expect(glovesSwitch(page)).toBeChecked();
  await expect(page.getByRole("banner")).toHaveCSS("height", "96px");
});

test("opens in normal mode when reading never ends", async ({ page }) => {
  await page.addInitScript(() => {
    // A request that never reports success or failure.
    IDBFactory.prototype.open = () => ({}) as IDBOpenDBRequest;
    new MutationObserver((_, observer) => {
      if (!document.querySelector("header")) return;
      Object.assign(window, { headerShownAt: performance.now() });
      observer.disconnect();
    }).observe(document, { subtree: true, childList: true });
  });
  await page.reload();

  await expect(page.getByRole("banner")).toHaveCSS("height", "72px");
  const shownAt = await page.evaluate(
    () => (window as Window & { headerShownAt?: number }).headerShownAt!,
  );
  // One second of waiting, plus some room for loading the page itself.
  expect(shownAt).toBeGreaterThanOrEqual(1000);
  expect(shownAt).toBeLessThan(2500);
  await expect(page.getByRole("status")).toBeEmpty();
});

test("warns when the choice cannot be saved, until closed or saved", async ({ page }) => {
  await breakSaving(page);
  const toggle = glovesSwitch(page);
  const notice = page.getByRole("status");

  await toggle.click();
  await expect(toggle).toBeChecked();
  await expect(page.getByRole("banner")).toHaveCSS("height", "96px");
  await expect(notice).toHaveText(noticeText);

  await page.getByRole("button", { name: "Cerrar aviso" }).click();
  await expect(notice).toBeEmpty();
  await expect(toggle).toBeChecked();

  await toggle.click();
  await expect(notice).toHaveText(noticeText);

  await page.evaluate(() => (window as Window & { restoreSaving?: () => void }).restoreSaving!());
  await toggle.click();
  await expect(notice).toBeEmpty();
});

test("the notice button is large enough and away from the switch", async ({ page }) => {
  await breakSaving(page);
  const toggle = glovesSwitch(page);
  const close = page.getByRole("button", { name: "Cerrar aviso" });

  // The first tap leaves gloves mode on and the second one turns it off.
  for (const minimum of [64, 44]) {
    await toggle.click();
    await expect(toggle).toBeChecked({ checked: minimum === 64 });
    const button = await box(close);
    const above = await box(toggle);

    expect(button.width).toBeGreaterThanOrEqual(minimum);
    expect(button.height).toBeGreaterThanOrEqual(minimum);
    expect(button.y - (above.y + above.height)).toBeGreaterThanOrEqual(8);
  }
});
