import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read=path=>readFile(new URL(path,import.meta.url),"utf8");
test("HER workout timer and substitution save failures remain recoverable",async()=>{
 const source=await read("../src/modules/workout.js");
 assert.match(source,/function showRestSaveWarning\(root,message\)/);
 assert.match(source,/Rest checkpoint save:/);
 assert.match(source,/Rest completion checkpoint:/);
 assert.match(source,/Retry saving/);
 assert.match(source,/Skip rest save:/);
 assert.match(source,/Workout substitution save:/);
 assert.match(source,/Your previous exercise has been restored/);
});
test("HER Tempo Coach rolls back an automatically completed set when saving fails",async()=>{
 const source=await read("../src/modules/workout.js");
 assert.match(source,/const save=async\(\)=>\{try\{await putRecord\("workouts",active\);return true;/);
 assert.match(source,/if\(!await save\(\)\)\{[\s\S]*?entry\.sets\.pop\(\);setsCompleted=previousSetsCompleted;active\.sequenceIndex=previousSequenceIndex;stage="save-error"/);
 assert.match(source,/Set not recorded/);
});
test("HER guided workout does not advance after a failed checkpoint",async()=>{
 const source=await read("../src/modules/workout.js");
 assert.match(source,/if\(!await persistGuidedProgress\(\)\)return;beginGuidedStep\(\)/);
});
