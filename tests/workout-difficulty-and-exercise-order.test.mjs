import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const source=await readFile(new URL("../src/modules/workout.js",import.meta.url),"utf8");
const layoutSource=await readFile(new URL("../src/modules/layout.js",import.meta.url),"utf8");
test("exercise library supports saved reordering and difficulty filtering",()=>{for(const feature of ["exerciseLibraryOrderRecordId","saveExerciseLibraryOrder","data-exercise-drag-id","data-library-move","data-library-difficulty","function exerciseDifficulty","orderedLibraryExercises().filter"])assert.ok(source.includes(feature),feature);});
test("workout routines are labelled and filterable by difficulty",()=>{for(const feature of ["function planDifficulty","data-routine-difficulty","routineDifficultyFilterLevels"])assert.ok(source.includes(feature),feature);});

test("exercise library filter rows have clear labels",()=>{for(const label of ["<strong>Exercise Type</strong>","<strong>Difficulty Level</strong>"])assert.ok(source.includes(label),label);});

test("exercise library filter widgets have distinct layout titles",()=>{assert.match(layoutSource,/if \(element\.classList\.contains\("filter-row"\)\)\s*\{\s*if \(element\.querySelector\("\[data-filter\]"\)\) return "Exercise Type";\s*if \(element\.querySelector\("\[data-library-difficulty\]"\)\) return "Difficulty Level";/);});


test("Exercise Library removes the empty heading widget and keeps both filters as named groups",()=>{
 assert.ok(!source.includes('<h3>Exercise Library</h3><p class="muted small-copy">Browse and arrange exercises.'));
 assert.ok(source.includes('<div class="exercise-filter-group"><p class="muted small-copy filter-group-title"><strong>Exercise Type</strong></p>'));
 assert.ok(source.includes('<div class="exercise-filter-group"><p class="muted small-copy filter-group-title"><strong>Difficulty Level</strong></p>'));
 assert.ok(source.includes('id="exercise-library-list"'));
 assert.ok(layoutSource.includes('element.classList.contains("exercise-filter-group")'));
});
