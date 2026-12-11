import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root=fileURLToPath(new URL("../",import.meta.url));

test("every local JavaScript dependency reachable from app startup is pre-cached for offline use",async()=>{
 const worker=await readFile(path.join(root,"service-worker.js"),"utf8");
 const cached=new Set([...worker.matchAll(/"\.\/([^"]+)"/g)].map(match=>match[1].split("?")[0]));
 const visited=new Set();
 async function visit(relative){
  relative=path.posix.normalize(relative);
  if(visited.has(relative))return;
  visited.add(relative);
  const source=await readFile(path.join(root,relative),"utf8");
  for(const match of source.matchAll(/(?:from\s*|import\s*\()\s*["'](\.\/?[^"']+)["']/g)){
   const dependency=path.posix.normalize(path.posix.join(path.posix.dirname(relative),match[1]));
   assert.ok(dependency.endsWith(".js"),"Expected a JavaScript module dependency: "+dependency);
   await visit(dependency);
  }
 }
 await visit("src/app.js");
 for(const dependency of visited)assert.ok(cached.has(dependency),"Offline shell is missing "+dependency);
});
