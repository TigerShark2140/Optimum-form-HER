import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("HER Aerobics has 18 distinct, individually described movements across three difficulty levels",async()=>{
 const source=await readFile(new URL("../src/modules/movement-centre.js",import.meta.url),"utf8");
 const block=source.match(/ aerobics:\{([\s\S]*?)\n \},\n yoga:\{/ )?.[1]||"";
 assert.ok(block,"Aerobics library block must exist");
 const moveBlock=block.match(/moves:\[([\s\S]*?)\n  \],\n  routines:/)?.[1]||"";
 const moves=[...moveBlock.matchAll(/^\s*\["([^"]+)","([^"]+)",(\d+),"([^"]+)","([^"]+)","(Beginner|Intermediate|Advanced)"\],?$/gm)];
 assert.equal(moves.length,18,"Aerobics must contain exactly 18 movements");
 assert.equal(new Set(moves.map(m=>m[1])).size,18,"Every movement must have a unique name");
 for(const level of ["Beginner","Intermediate","Advanced"])assert.equal(moves.filter(m=>m[6]===level).length,6,level+" must contain six movements");
 assert.equal(new Set(moves.map(m=>m[4])).size,18,"Every movement must have its own distinct instruction");
 assert.equal(new Set(moves.map(m=>m[5])).size,18,"Every movement must have its own adaptation");
 const routines=[...block.matchAll(/\["([^"]+)","(Beginner|Intermediate|Advanced)",\d+,\[([^\]]+)\],"([^"]+)"\]/g)];
 assert.equal(routines.length,3,"Each difficulty must have a guided programme");
 for(const routine of routines){
  const names=[...routine[3].matchAll(/"([^"]+)"/g)].map(m=>m[1]);
  assert.ok(names.length>=5,"Each guided programme must include at least five movements");
  for(const name of names)assert.ok(moves.some(m=>m[1]===name),routine[1]+" programme references unknown movement "+name);
 }
 assert.ok(source.includes('m[5]===filter'),"Difficulty tabs must filter by the movement's level");
 assert.ok(source.includes('esc(m[5]||m[1])'),"Movement cards must display their difficulty level");
});
