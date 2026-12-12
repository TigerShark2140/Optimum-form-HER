import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const source=await readFile(new URL("../src/modules/workout.js",import.meta.url),"utf8");
test("guided visibility checkpoint failure remains visibly unsaved until a successful retry",()=>{
 assert.match(source,/try\{await putRecord\("workouts",active\);active\.guidedState\.persistenceFailed=false;\}catch\(error\)\{active\.guidedState\.persistenceFailed=true;/);
 assert.match(source,/state\.persistenceFailed\?"The latest progress could not be saved/);
 assert.match(source,/current\.persistenceFailed=true;notice="Your routine could not be resumed/);
});
