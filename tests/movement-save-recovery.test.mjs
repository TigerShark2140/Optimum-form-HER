import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/modules/movement-centre.js", import.meta.url), "utf8");

test("Yoga and Aerobics guided movement save failures pause and offer a retry", () => {
  assert.match(source, /const persistMovementSafely=async\(\)=>/);
  assert.match(source, /Your programme has been paused because progress could not be saved/);
  assert.match(source, /Retry saving progress/);
  assert.match(source, /await stopTimer\(\)/);
});

test("completed movement programmes reuse one completion record when a save is retried", () => {
  assert.match(source, /let pendingCompletionRecord=null/);
  assert.match(source, /if\(!pendingCompletionRecord\)pendingCompletionRecord=\{id:"movement-"/);
  assert.match(source, /const record=pendingCompletionRecord/);
  assert.match(source, /pendingCompletionRecord=null;clearMovementSaveWarning\(\)/);
  assert.match(source, /Your programme is complete, but its history could not be saved yet/);
});

test("Yoga and Aerobics movement sessions checkpoint when the installed app is closed or navigated away", () => {
  assert.match(source, /pageHideHandler=\(\)=>\{if\(!routine\)return/);
  assert.match(source, /window\.addEventListener\("pagehide",pageHideHandler\)/);
  assert.match(source, /window\.removeEventListener\("pagehide",pageHideHandler\)/);
});

test("moving to the next guided movement handles persistence failures without an unhandled save rejection", () => {
  assert.match(source, /if\(index<routine\[3\]\.length-1\)\{index\+\+;showStep\(\);\}else await finish\(\)/);\n  assert.match(source, /const showStep=\(\)=>[\s\S]*?void persistMovementSafely\(\)/);
});
