import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { resolve, sep } from "node:path";
import { chromium } from "playwright-core";

// Intercept a local production export, or supply a deployed Pages URL.
const base = new URL(process.argv[2] ?? "https://cards.test/3d-birthday-cards/");
const root = resolve("out");
const local = base.hostname === "cards.test";
if (local) assert(existsSync(resolve(root, "index.html")), "Build the static export first.");
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || "chrome", args: ["--enable-gpu", "--mute-audio"] });

async function check(name, scenario) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400) errors.push(new URL(response.url()).pathname);
  });
  if (local) await page.context().route(base.href + "**", async (route) => {
    const url = new URL(route.request().url());
    const relative = url.pathname.slice(base.pathname.length);
    let file = resolve(root, relative + (url.pathname.endsWith("/") ? "index.html" : ""));
    // Next's Windows export writes nested segments. The Linux Pages build uses dots.
    if (process.platform === "win32" && !existsSync(file)) file = file.replace(".__PAGE__.txt", sep + "__PAGE__.txt");
    if (!file.startsWith(root + sep) || !existsSync(file)) return route.fulfill({ status: 404 });
    await route.fulfill({ path: file });
  });
  try {
    await scenario(page);
    assert.deepEqual(errors, []);
    console.log("PASS", name);
  } finally {
    await page.close();
  }
}

// Hold application scripts until after a real touch. CSS, markup and links are available.
async function beforeHydration(page, tap) {
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  await page.route("**/_next/**/*.js*", async (route) => {
    await gate;
    await route.fallback();
  });
  try {
    await page.goto(base.href, { waitUntil: "commit" });
    await page.locator(".gallery-shell:not([data-interactive])").waitFor();
    await tap();
  } finally {
    release();
  }
}

try {
  await check("first flip before hydration", async (page) => {
    await beforeHydration(page, () => page.locator(".dock-open").tap());
    await page.locator('.dock-open[aria-pressed="true"]').waitFor();
    await page.locator('canvas[data-engine="three-worker"]').waitFor();
    await page.locator(".dock-open").tap();
    await page.locator('.dock-open[aria-pressed="false"]').waitFor();
  });

  await check("select then create before hydration", async (page) => {
    await beforeHydration(page, async () => {
      await page.locator('[data-template="teddy-birthday"]').tap();
      await page.locator(".dock-create").tap();
      await page.waitForURL("**/editor/**", { waitUntil: "commit" });
    });
    await page.locator('.editor-shell[data-theme="teddy-birthday"] .editor-next').tap();
    await page.waitForFunction(() => document.activeElement?.placeholder === "TA 的名字");
  });

  for (const webgl of [true, false]) {
    await check(webgl ? "worker unavailable" : "WebGL unavailable", async (page) => {
      await page.addInitScript((allowWebGL) => {
        Object.defineProperty(HTMLCanvasElement.prototype, "transferControlToOffscreen", { value: undefined });
        if (!allowWebGL) {
          const original = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
            if (kind === "webgl2") { window.triedWebGL = true; return null; }
            return original.call(this, kind, ...args);
          };
        }
      }, webgl);
      await page.goto(base.href);
      if (webgl) await page.locator('canvas[data-engine="three"]').waitFor();
      else await page.waitForFunction(() => window.triedWebGL);
      await page.locator(".birthday-scene-surface").tap();
      await page.locator('.dock-open[aria-pressed="true"]').waitFor();
      await page.locator(".dock-create").tap();
      await page.locator(".editor-next").waitFor();
    });
  }
} finally {
  await browser.close();
}
