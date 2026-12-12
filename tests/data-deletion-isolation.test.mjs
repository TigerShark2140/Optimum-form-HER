import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("HER full-data deletion clears every HER record store without clearing the app shell", async () => {
  const [database, app, worker, manifestText] = await Promise.all([
    read("../src/core/database.js"),
    read("../src/app.js"),
    read("../service-worker.js"),
    read("../manifest.json")
  ]);
  const storesMatch = database.match(/const STORES = (\[[^\n]+\]);/);
  assert.ok(storesMatch, "The complete IndexedDB store list must remain explicit");
  assert.deepEqual(JSON.parse(storesMatch[1]), ["settings", "workouts", "schedule", "nutrition", "kegel", "progress"]);
  assert.match(database, /const DB_NAME = "optimum-form-her"/);
  const deletion = database.slice(database.indexOf("export async function clearAllRecords()"));
  assert.match(deletion, /db\.transaction\(STORES, "readwrite"\)/);
  assert.match(deletion, /for \(const storeName of STORES\) transaction\.objectStore\(storeName\)\.clear\(\)/);
  assert.match(app, /await clearAllRecords\(\);[\s\S]*?window\.location\.reload\(\)/);
  assert.match(worker, /key\.startsWith\("optimum-form-her-"\)/);
  assert.doesNotMatch(worker, /key\.startsWith\("optimum-form-shell-/);
  assert.equal(JSON.parse(manifestText).name, "Optimum Form HER");
});
