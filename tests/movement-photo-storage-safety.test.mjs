import test from "node:test";
import assert from "node:assert/strict";
import { safeMovementPhotoDataUrl } from "../src/modules/movement-centre.js";
import { readFile } from "node:fs/promises";

test("Aerobics and Yoga demonstration photos are resized and capped before local storage", async () => {
 const movement = await readFile(new URL("../src/modules/movement-centre.js", import.meta.url), "utf8");
 assert.match(movement, /optimized\.length>350000/);
 assert.match(movement, /attempt<4/);
 assert.match(movement, /image is still too large after compression/);
});

test("Aerobics and Yoga reload their saved demonstration photos from local storage", async () => {
 const movement = await readFile(new URL("../src/modules/movement-centre.js", import.meta.url), "utf8");
 assert.match(movement, /const savedProgress=await getAllRecords\("progress"\)/);
 assert.match(movement, /record\?\.kind==="movement-reference-photo"/);
 assert.match(movement, /record\.trainingStyle===kind/);
 assert.match(movement, /photoRecords=Object\.fromEntries/);
});

test("service worker waits for client claiming during activation", async () => {
 const worker = await readFile(new URL("../service-worker.js", import.meta.url), "utf8");
 assert.match(worker, /event\.waitUntil\(Promise\.all\(\[[\s\S]*self\.clients\.claim\(\)[\s\S]*\]\)\)/);
});

test("movement reference photos are loaded once per centre visit, not on every search render", async () => {
 const movement = await readFile(new URL("../src/modules/movement-centre.js", import.meta.url), "utf8");
 assert.match(movement, /photosLoaded=false/);
 assert.match(movement, /if\(!photosLoaded\)\{/);
 assert.match(movement, /photosLoaded=true/);
});
test("movement sessions exclude time spent while the app is backgrounded, even when the timer was not running", async () => {
 const movement = await readFile(new URL("../src/modules/movement-centre.js", import.meta.url), "utf8");
 assert.match(movement, /if\(document\.hidden\)\{[\s\S]*if\(running\)void pauseTimer\(\);[\s\S]*else if\(!pauseStarted\)pauseStarted=Date\.now\(\);[\s\S]*\}else if\(pauseStarted\)\{[\s\S]*pausedTotal\+=Date\.now\(\)-pauseStarted;pauseStarted=0;/);
});

test("Progress camera stops and countdown is cancelled when leaving, hiding or unloading the screen", async () => {
 const source = await readFile(new URL("../src/modules/progress.js", import.meta.url), "utf8");
 assert.match(source, /const stopAndHideCamera=\(\)=>\{stopProgressCamera\(\);if\(cameraPanel\)cameraPanel\.hidden=true;\}/);
 assert.match(source, /document\.addEventListener\("visibilitychange",onCameraVisibilityChange\)/);
 assert.match(source, /window\.addEventListener\("optimum-form-screen-change",onCameraScreenChange\)/);
 assert.match(source, /window\.addEventListener\("pagehide",onCameraPageHide\)/);
 assert.match(source, /const stopProgressCamera=\(\)=>\{[\s\S]*stopCameraCountdown\(\);[\s\S]*track\.stop\(\)/);
});

test("Progress camera permission requests cannot activate after leaving or hiding the screen", async () => {
 const source = await readFile(new URL("../src/modules/progress.js", import.meta.url), "utf8");
 assert.match(source, /cameraRequestRevision=0/);
 assert.match(source, /const requestRevision=\+\+cameraRequestRevision/);
 assert.match(source, /requestRevision!==cameraRequestRevision\|\|document\.visibilityState==="hidden"/);
 assert.match(source, /cameraRequestRevision\+\+;stopCameraCountdown\(\)/);
});

test("restored movement photos accept only bounded local JPEG data URLs",()=>{
 const valid="data:image/jpeg;base64,"+"A".repeat(100);
 assert.equal(safeMovementPhotoDataUrl(valid),valid);
 for(const value of ["https://example.com/photo.jpg","data:text/html;base64,PHNjcmlwdD4=","data:image/png;base64,AAAA","data:image/jpeg;base64,"])assert.equal(safeMovementPhotoDataUrl(value),"");
 assert.equal(safeMovementPhotoDataUrl("data:image/jpeg;base64,"+"A".repeat(350001)),"");
});

test("Yoga and Aerobics movement details support silent looping 3–5 second local videos",async()=>{
 const movement=await readFile(new URL("../src/modules/movement-centre.js",import.meta.url),"utf8");
 for(const feature of ["movement-reference-video:","Choose / Record 3–5 sec video","autoplay muted loop playsinline","capture=\\"environment\\"","approximately 3–5 seconds long","data-movement-video-reset","videoRecords=Object.fromEntries"])assert.ok(movement.includes(feature),"Missing feature: "+feature);
});
test("Yoga and Aerobics looping videos are validated and retained in encrypted local backups",async()=>{
 const database=await readFile(new URL("../src/core/database.js",import.meta.url),"utf8");
 assert.ok(database.includes('"movement-reference-video"'));
 assert.ok(database.includes("8500000"));
 assert.ok(database.includes("data:video"));
});
