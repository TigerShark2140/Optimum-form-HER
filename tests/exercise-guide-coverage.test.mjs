import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("every HER built-in and owner-program exercise resolves to a three-stage body-style guide",async()=>{
 const source=await readFile(new URL("../src/modules/workout.js",import.meta.url),"utf8");
 const baseStart=source.indexOf("const EXERCISES = ["),baseEnd=source.indexOf("];",baseStart);
 const expandedStart=source.indexOf("const EXPANDED_PROGRAM_EXERCISES = ["),expandedEnd=source.indexOf("];",expandedStart);
 assert.ok(baseStart>=0&&baseEnd>baseStart,"The base exercise library must remain present");
 assert.ok(expandedStart>=0&&expandedEnd>expandedStart,"The expanded owner program must remain present");
 const baseIds=[...source.slice(baseStart,baseEnd).matchAll(/id:"([^"]+)"/g)].map(match=>match[1]);
 const expandedIds=[...source.slice(expandedStart,expandedEnd).matchAll(/"id":\s*"([^"]+)"/g)].map(match=>match[1]);
 const poseBlock=source.match(/const EXERCISE_POSES = \{([\s\S]*?)\n\};/)?.[1]||"";
 const poseKeys=new Set([...poseBlock.matchAll(/^\s*"([^"]+)"\s*:/gm)].map(match=>match[1]));
 const familyBlock=source.match(/const EXERCISE_POSE_FAMILY = (\{[\s\S]*?\});/)?.[1]||"";
 const families=new Map([...familyBlock.matchAll(/"([^"]+)"\s*:\s*"([^"]+)"/g)].map(match=>[match[1],match[2]]));
 for(const id of baseIds)assert.ok(poseKeys.has(id),"Base exercise is missing its own pose guide: "+id);
 for(const id of expandedIds){
  const resolved=poseKeys.has(id)?id:families.get(id);
  assert.ok(resolved&&poseKeys.has(resolved),"Owner-program exercise is missing a valid pose guide: "+id);
 }
 assert.ok(source.includes("guide.poses.map((pose,index)=>"),"Every exercise guide must render three stages");
 assert.ok(source.includes("exercisePoseSvg(pose,ex.id,index)"),"Every stage must use the body-style SVG renderer");
});
