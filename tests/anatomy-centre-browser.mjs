import assert from "node:assert/strict";

const playwrightPath = process.env.PLAYWRIGHT_MODULE || "playwright";
const { chromium } = await import(playwrightPath);
const baseUrl = process.env.HER_TEST_URL || "http://127.0.0.1:4173";
const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage"]
});
const context = await browser.newContext({
  viewport: { width: 375, height: 812 },
  deviceScaleFactor: 1,
  serviceWorkers: "block"
});
const page = await context.newPage();
const pageErrors = [];
const requests = [];
page.on("pageerror", error => pageErrors.push(error.message));
page.on("request", request => requests.push(request.url()));

try {
  await page.goto(baseUrl + "/?seed=1", { waitUntil: "domcontentloaded" });
  await page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open("optimum-form-her", 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const store of ["settings", "workouts", "schedule", "nutrition", "kegel", "progress"]) {
        if (!db.objectStoreNames.contains(store)) db.createObjectStore(store, { keyPath: "id" });
      }
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction("settings", "readwrite");
      transaction.objectStore("settings").put({ id: "setupComplete", value: true });
      transaction.objectStore("settings").put({ id: "profile", value: {} });
      transaction.oncomplete = () => { db.close(); resolve(); };
      transaction.onerror = () => reject(transaction.error);
    };
  }));
  await page.goto(baseUrl + "/?atlas-paused-test=1", { waitUntil: "domcontentloaded" });
  await page.locator("#main-content .home-grid").waitFor({ state: "visible", timeout: 30000 });
  assert.equal(await page.locator('.home-grid [data-go="anatomy-atlas"]').count(), 0,
    "HER home grid must not expose the Interactive Anatomy Atlas while its female 3D model is paused");
  assert.equal(await page.locator(".home-grid .anatomy-atlas-home-tile").count(), 0,
    "the temporary Atlas portal must be absent from HER");
  await page.waitForTimeout(500);
  assert.ok(!requests.some(url => url.includes("anatomy-female.glb")),
    "HER must not download the female anatomy model while the Atlas portal is removed");
  assert.ok(!requests.some(url => url.includes("anatomy-male.glb")),
    "HER must never request the male anatomy model");
  assert.deepEqual(pageErrors, [], "HER home should load without browser errors");
  await page.screenshot({ path: "/tmp/her-atlas-paused.png", fullPage: true });
  console.log("HER Atlas pause check passed: portal hidden, model not loaded, home screen healthy.");
} catch (error) {
  console.error("HER Atlas pause check failed:", error.message);
  await page.screenshot({ path: "/tmp/her-atlas-paused-failure.png", fullPage: true }).catch(() => {});
  console.error("Browser errors:", JSON.stringify(pageErrors));
  console.error("Observed model requests:", JSON.stringify(requests.filter(url => url.includes("anatomy-"))));
  throw error;
} finally {
  await browser.close();
}
