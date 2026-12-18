import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Yoga library contains 24 photographed poses split evenly across three levels", async () => {
  const source = await readFile(new URL("../src/modules/movement-centre.js", import.meta.url), "utf8");
  const start = source.indexOf(" yoga:{");
  const end = source.indexOf("\n }\n};", start);
  const yoga = source.slice(start, end);
  assert.ok(yoga.includes('title:"Yoga"'));
  assert.equal((yoga.match(/\["[^\]]*","[^"]*",\d+,"[^"]*","[^"]*","Beginner",/g) || []).length, 8);
  assert.equal((yoga.match(/\["[^\]]*","[^"]*",\d+,"[^"]*","[^"]*","Intermediate",/g) || []).length, 8);
  assert.equal((yoga.match(/\["[^\]]*","[^"]*",\d+,"[^"]*","[^"]*","Advanced",/g) || []).length, 8);
  assert.ok(yoga.includes("Beginner Yoga Foundations"));
  assert.ok(yoga.includes("Intermediate Balance & Strength"));
  assert.ok(yoga.includes("Advanced Yoga Progressions"));
  assert.ok(yoga.includes("Headstand — Sirsasana"));
  assert.ok(yoga.includes("qualified yoga teacher"));
});

test("Yoga pose cards display credited reference photos and preserve user photo overrides", async () => {
  const source = await readFile(new URL("../src/modules/movement-centre.js", import.meta.url), "utf8");
  assert.ok(source.includes('loading="lazy"'));
  assert.ok(source.includes("REFERENCE PHOTO · "));
  assert.ok(source.includes("Image source &amp; licence"));
  assert.ok(source.includes('photo?\'<figure class="movement-personal-photo">'));
  assert.ok(source.includes('video?\'<figure class="movement-personal-photo movement-personal-video">'));
});

test("service worker caches externally hosted yoga photos after first online use", async () => {
  const worker = await readFile(new URL("../service-worker.js", import.meta.url), "utf8");
  assert.ok(worker.includes("optimum-form-her-shell-v89"));
  assert.ok(worker.includes("isYogaReferenceImage"));
  assert.ok(worker.includes("https://commons.wikimedia.org"));
  assert.ok(worker.includes("https://upload.wikimedia.org"));
  assert.ok(worker.includes("https://raw.githubusercontent.com"));
  assert.ok(worker.includes("https://owngym-assets.pages.dev"));
  assert.ok(worker.includes("isOwnGymCatalogue"))
  assert.ok(worker.includes("Do not cache cross-origin GIF image requests"));
  assert.ok(worker.includes("cache.put(event.request, response.clone())"));
});
