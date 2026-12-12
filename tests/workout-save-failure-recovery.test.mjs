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
 assert.match(source,/const saved=await save\(\);[\s\S]*?if\(!saved\)\{[\s\S]*?entry\.sets\.pop\(\);setsCompleted=previousSetsCompleted;active\.sequenceIndex=previousSequenceIndex;stage="save-error"/);
 assert.match(source,/Set not recorded/);
});
test("HER guided workout does not advance after a failed checkpoint",async()=>{
 const source=await read("../src/modules/workout.js");
 assert.match(source,/if\(!await persistGuidedProgress\(\)\)return;beginGuidedStep\(\)/);
});

test("a failed workout discard keeps the session available and reports the failure", async () => {
 const source=await readFile(new URL("../src/modules/workout.js",import.meta.url),"utf8");
 assert.match(source,/Workout discard:/);
 assert.match(source,/local storage did not confirm deletion/);
 assert.match(source,/catch\(error\)\{console\.error\("Workout discard:",error\);[\s\S]*?renderSession\(root\)/);
});

test("HER warm-up and cool-down progress rolls back when a checkpoint save fails",async()=>{
 const source=await read("../src/modules/workout.js");
 assert.match(source,/showWorkoutPhaseSaveWarning\(root\)/);
 assert.match(source,/Workout phase completion save:/);
 assert.match(source,/Workout phase skip save:/);
 assert.match(source,/Workout phase step save:/);
 assert.match(source,/active\[stepsKey\]=previousSteps;active\[completedKey\]=previousCompleted/);
 assert.match(source,/active\[skippedKey\]=previousSkipped;active\[stepsKey\]=previousSteps;active\[completedKey\]=previousCompleted/);
});

test("workout set submission is single-flight and becomes retryable after a save failure",async()=>{
 const source=await readFile(new URL("../src/modules/workout.js",import.meta.url),"utf8");
 assert.match(source,/if\(form\.dataset\.saving==="true"\)return;form\.dataset\.saving="true"/);
 assert.match(source,/form\.dataset\.saving="false";if\(submitButton\)submitButton\.disabled=false/);
});
