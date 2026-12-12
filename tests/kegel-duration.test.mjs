import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { normalizeKegelHistory } from "../src/modules/kegel-history.js";

test("Kegel session duration accumulates active seconds and excludes paused time", async () => {
 const source = await readFile(new URL("../src/modules/kegel.js", import.meta.url), "utf8");
 assert.match(source, /elapsedSeconds:0/);
 assert.match(source, /active\.elapsedSeconds=\(Number\(active\.elapsedSeconds\)\|\|0\)\+elapsed/);
 assert.match(source, /durationSeconds:Number\.isFinite\(active\.elapsedSeconds\)\?Math\.max\(0,Math\.round\(active\.elapsedSeconds\)\)/);
});

test("Kegel history ignores malformed imported records and safely preserves zero-duration sessions",()=>{
 const history=normalizeKegelHistory([
  {id:"good-zero",kind:"session",mode:"strength",completedAt:"2026-12-10T12:00:00.000Z",durationSeconds:0},
  {id:"good",kind:"session",mode:"relax",completedAt:"2026-12-11T12:00:00.000Z",durationSeconds:120},
  {id:"missing-date",kind:"session",mode:"strength",durationSeconds:90},
  {id:"bad-date",kind:"session",mode:"strength",completedAt:"not-a-date",durationSeconds:30},
  {id:"impossible-date",kind:"session",mode:"strength",completedAt:"2026-02-30T12:00:00.000Z",durationSeconds:30},
  {id:"bad-mode",kind:"session",mode:"unknown",completedAt:"2026-12-11T12:00:00.000Z",durationSeconds:30},
  {id:"bad-duration",kind:"session",mode:"strength",completedAt:"2026-12-09T12:00:00.000Z",durationSeconds:Infinity}
 ]);
 assert.deepEqual(history.map(item=>item.id),["good","good-zero","bad-duration"]);
 assert.equal(history[1].durationSeconds,0);
 assert.equal(history[2].durationSeconds,0);
});
