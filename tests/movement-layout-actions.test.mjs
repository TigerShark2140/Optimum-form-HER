import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Yoga, Aerobics and Kegel controls remain in their own cards across the shared layout", async () => {
  const source = await readFile(new URL("../src/modules/layout.js", import.meta.url), "utf8");
  assert.match(source, /querySelectorAll\("\[data-layout-primary-action='true'\]"\)/);
  assert.doesNotMatch(source, /querySelectorAll\("button, a, \[role='button'\]"\)/);
  assert.match(source, /layout-collapse-toggle/);
});
