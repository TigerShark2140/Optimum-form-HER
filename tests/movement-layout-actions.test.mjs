import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Yoga and Aerobics keep each Start button inside its own card", async () => {
  const source = await readFile(new URL("../src/modules/layout.js", import.meta.url), "utf8");
  assert.match(source, /!\[\s*"workout",\s*"aerobics",\s*"yoga"\s*\]\.includes\(page\)/);
  assert.match(source, /layout-widget-primary-actions/);
  assert.match(source, /layout-collapse-toggle/);
});
