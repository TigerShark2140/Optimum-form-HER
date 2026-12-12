import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const icon=await readFile(new URL("../assets/app-icon.svg",import.meta.url),"utf8");
const html=await readFile(new URL("../index.html",import.meta.url),"utf8");
const manifest=JSON.parse(await readFile(new URL("../manifest.json",import.meta.url),"utf8"));
test("Optimum Form HER keeps its own branded Home Screen icon and app identity",()=>{
 assert.equal(manifest.name,"Optimum Form HER");
 assert.match(html,/apple-touch-icon\.png/);
 assert.match(icon,/#f044a5/i);
 assert.doesNotMatch(icon,/#258cff/i);
});
