import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read=path=>readFile(new URL(path,import.meta.url),"utf8");

test("HER uses the approved electric-blue default and matching accent palette",async()=>{
 const [app,index,css,readme,releaseChecklist]=await Promise.all([
  read("../src/app.js"),read("../index.html"),read("../styles/app.css"),
  read("../README.md"),read("../docs/RELEASE_CHECKLIST.md")
 ]);
 assert.match(app,/accentColor:"blue"/);
 assert.match(app,/accentColor\|\|"blue"/);
 assert.match(app,/!\["blue","violet","green","orange"\]\.includes\(savedPreferences\.accentColor\)/);
 assert.match(app,/savedPreferences\.accentColor="blue"/);
 assert.match(index,/value="blue">Electric blue/);
 assert.doesNotMatch(index,/value="pink">Electric pink/);
 assert.match(css,/html\[data-accent="blue"\]\{--blue:#3d8dff/);
 assert.match(css,/html\[data-accent="violet"\]/);
 assert.match(css,/html\[data-accent="green"\]/);
 assert.match(css,/html\[data-accent="orange"\]/);
 assert.match(readme,/electric blue as the default accent/i);
 assert.doesNotMatch(readme,/electric-pink|pink Home Screen|pink SVG/i);
 assert.match(releaseChecklist,/electric-blue app icon/i);
 assert.equal(releaseChecklist.includes("\\n"),false);
});

test("HER presents the one-way ChatGPT Coach Plan import rather than an AI chat feature",async()=>{
 const [app,index,coach]=await Promise.all([read("../src/app.js"),read("../index.html"),read("../src/modules/ai-coach.js")]);
 assert.match(index,/ChatGPT Coach Plan/);
 assert.match(app,/"ai-coach":"ChatGPT Coach Plan"/);
 assert.match(app,/"aerobics",\s*"yoga"/);
 assert.match(coach,/does not contain a chat window or connect to an AI service/);
 assert.match(coach,/Approve and import plan/);
 assert.doesNotMatch(index,/AI Personal Coach/);
 assert.doesNotMatch(index,/Edging Centre/i);
 assert.match(index,/manual one-way import/i);
 assert.doesNotMatch(index,/secure AI connection|data-sharing choices/i);
});
