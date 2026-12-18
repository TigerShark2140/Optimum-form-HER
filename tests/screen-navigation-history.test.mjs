import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Back returns one history entry at a time and never invents Home as a fallback", async () => {
  const app = await readFile(new URL("../src/app.js", import.meta.url), "utf8");
  assert.match(app, /const previous=screenHistory\.pop\(\);\s*if\(previous\)showScreen\(previous,\{fromBack:true\}\);/);
  assert.doesNotMatch(app, /screenHistory\.pop\(\)\s*\|\|\s*"home"/);
});

test("Home resets old navigation history and Back is hidden when no previous screen exists", async () => {
  const app = await readFile(new URL("../src/app.js", import.meta.url), "utf8");
  assert.match(app, /if\(name==="home"\)\{\s*\/\/ Home is the navigation root\. Returning Home starts a fresh history\.\s*screenHistory\.length=0;/);
  assert.match(app, /backButton\.hidden=name==="home"\|\|screenHistory\.length===0/);
});
