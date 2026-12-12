import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");

test("HER keeps its local database, service-worker cache, and backups independently identified", async () => {
  const [database, worker, backup, manifest] = await Promise.all([
    read("../src/core/database.js"),
    read("../service-worker.js"),
    read("../src/modules/backup.js"),
    read("../manifest.json")
  ]);

  assert.match(database, /const DB_NAME = "optimum-form-her"/);
  assert.match(worker, /const CACHE_NAME = "optimum-form-her-shell-v40"/);
  assert.match(worker, /key\.startsWith\("optimum-form-her-"\)/);
  assert.match(backup, /app:"Optimum Form HER"/);
  assert.match(backup, /optimum-form-her-backup-/);
  assert.equal(JSON.parse(manifest).name, "Optimum Form HER");
  assert.doesNotMatch(database, /DB_NAME\s*=\s*"optimum-form"/);
  assert.doesNotMatch(worker, /optimum-form-shell-/);
});
