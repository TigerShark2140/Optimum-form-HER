import assert from "node:assert/strict";

const playwrightPath = process.env.PLAYWRIGHT_MODULE || "playwright";
const { chromium } = await import(playwrightPath);
const baseUrl = process.env.HER_TEST_URL || "http://127.0.0.1:4173";
const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--enable-webgl", "--ignore-gpu-blocklist", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]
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
  await page.goto(baseUrl + "/?anatomy-test=1", { waitUntil: "domcontentloaded" });
  await page.locator('[data-go="anatomy-atlas"]').first().waitFor({ state: "visible", timeout: 30000 });
  await page.locator('[data-go="anatomy-atlas"]').first().click();
  await page.locator(".anatomy-centre-tabs").waitFor({ state: "visible", timeout: 30000 });
  assert.equal(await page.locator(".bottom-nav").evaluate(element => element.hidden), true, "bottom navigation should not cover the Anatomy Centre viewer");
  await page.waitForFunction(() => document.querySelector("#muscle-model-status")?.textContent.includes("Female Anatomy Atlas ready"), { timeout: 120000 });

  const initial = await page.evaluate(() => window.__herAnatomyDebug?.getState());
  assert.ok(initial?.loaded, "female model should load");
  assert.ok(initial.muscleMeshCount > 0, "female muscle meshes should be selectable");
  assert.ok(initial.mappedMuscleMeshCount > 0, "female muscle groups should map to recovery regions: " + JSON.stringify(initial.muscleNames));
  assert.ok(initial.boneMeshCount > 0, "female bone meshes should be selectable");
  console.log("Initial female model state:", JSON.stringify(initial));
  await page.screenshot({ path: "/tmp/her-anatomy-success.png", fullPage: true });
  assert.ok(initial.renderedTriangles > 0, "the female anatomy model must render visible geometry");
  assert.ok(initial.smoothedSkinVertices > 0, "the female skin surface should be smoothed over the external pubic area");
  assert.equal(await page.locator('[data-preset="skin"]').textContent(), "Skin");
  assert.ok(initial.bodySize && initial.bodySize.y > 0, "female anatomy body bounds should be measurable");
  assert.ok(initial.breastShapeDiagnostics?.breastVertexCount > 0, "the female chest should have localized breast shaping");
  assert.ok(initial.breastShapeDiagnostics?.maxBreastDisplacement > 0.15, "the fuller breast contour should be visible in the shaped geometry");
  assert.equal(await page.locator("[data-layer]").count(), 6, "all six layer controls should be present");
  assert.ok(requests.some(url => url.includes("anatomy-female.glb")), "the female GLB should be requested");
  assert.ok(!requests.some(url => url.includes("anatomy-male.glb")), "HER must never request the male GLB");

  const layout = await page.evaluate(() => {
    const stage = document.querySelector("#muscle-model-viewer").getBoundingClientRect();
    const controls = document.querySelector(".anatomy-centre-controls").getBoundingClientRect();
    return { height: stage.height, stageBottom: stage.bottom, controlsTop: controls.top };
  });
  assert.ok(layout.height >= 320 && layout.height <= 562.5, "the 3D viewer should stay within the phone-friendly height");
  assert.ok(layout.controlsTop >= layout.stageBottom - 1, "layer controls should sit below the model without overlap");

  await page.locator('[data-layer="underwear"]').uncheck();
  await page.locator('[data-layer="skin"]').check();
  await page.waitForFunction(() => window.__herAnatomyDebug?.getState().visibility.skin);
  await page.screenshot({ path: "/tmp/her-anatomy-skin.png", fullPage: true });
  await page.locator('[data-layer="skin"]').uncheck();
  await page.locator('[data-layer="muscles"]').check();
  const muscleState = await page.evaluate(() => window.__herAnatomyDebug.getState());
  console.log("Female muscle layer state:", JSON.stringify(muscleState));
  assert.equal(muscleState.visibility.muscles, true, "the muscle layer checkbox should activate the muscle layer");
  const musclePoint = await page.evaluate(() => window.__herAnatomyDebug.pickPoint("muscles"));
  assert.ok(musclePoint, "a visible female muscle should be available for picking");
  await page.locator("#muscle-model-viewer canvas").click({ position: { x: musclePoint.x, y: musclePoint.y } });
  await page.waitForFunction(() => window.__herAnatomyDebug?.getState().lastSelection?.kind === "muscle", { timeout: 10000 });
  const muscleSelection = await page.evaluate(() => window.__herAnatomyDebug.getState().lastSelection);
  assert.ok(muscleSelection.name, "muscle selection should include a structure name");

  await page.locator('[data-anatomy-tab="rehabilitation"]').click();
  await page.waitForFunction(() => document.querySelector("#rehab-selected-anatomy")?.textContent.includes("Recommended stretches"));
  const rehabText = await page.locator("#rehab-selected-anatomy").textContent();
  assert.ok(rehabText.includes(muscleSelection.name), "Rehab tab should show the selected muscle");
  assert.ok(rehabText.includes("Recommended stretches"), "Rehab tab should show targeted gentle movement ideas");

  await page.locator('[data-anatomy-tab="recovery"]').click();
  await page.waitForFunction(() => document.querySelector("#muscle-selected-detail")?.textContent.includes("Last trained") || document.querySelector("#muscle-selected-detail")?.textContent.includes("No completed session"));
  await page.locator('[data-anatomy-tab="training"]').click();
  const trainingLabel = await page.locator("#anatomy-panel-training #training-selected-label").first().textContent();
  assert.ok(trainingLabel.includes(muscleSelection.name), "Training tab should identify the selected muscle");

  await page.locator('[data-layer="muscles"]').uncheck();
  await page.locator('[data-layer="skeleton"]').check();
  const bonePoint = await page.evaluate(() => window.__herAnatomyDebug.pickPoint("skeleton"));
  assert.ok(bonePoint, "a visible female bone should be available for picking");
  await page.locator("#muscle-model-viewer canvas").click({ position: { x: bonePoint.x, y: bonePoint.y } });
  await page.waitForFunction(() => window.__herAnatomyDebug?.getState().lastSelection?.kind === "bone", { timeout: 10000 });

  await page.locator('[data-layer="tendons"]').check();
  await page.waitForFunction(() => document.querySelector("#muscle-model-status")?.textContent.includes("does not yet include a separate tendon/ligament mesh layer"));
  await page.locator('[data-anatomy-tab="rehabilitation"]').click();
  await page.waitForFunction(() => document.querySelector("#anatomy-panel-rehabilitation")?.textContent.includes("Rehabilitation") || document.querySelector("#anatomy-panel-rehabilitation")?.textContent.includes("Injury"));
  assert.deepEqual(pageErrors, [], "the Anatomy Centre should not throw browser errors");
  console.log("HER female Anatomy Centre browser checks passed.");
} catch (error) {
  const status = await page.locator("#muscle-model-status").textContent().catch(() => "No anatomy status available");
  console.error("HER Anatomy Centre browser check failed:", error.message);
  console.error("Viewer status:", status);
  await page.screenshot({ path: "/tmp/her-anatomy-failure.png", fullPage: true }).catch(() => {});
  const debugState = await page.evaluate(() => window.__herAnatomyDebug?.getState()).catch(() => null);
  console.error("Anatomy debug state:", JSON.stringify(debugState));
  console.error("Browser errors:", pageErrors);
  throw error;
} finally {
  await browser.close();
}
