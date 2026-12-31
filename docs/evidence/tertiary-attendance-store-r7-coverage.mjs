import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const [before,after] = process.argv.slice(2).map(path=>JSON.parse(readFileSync(path,'utf8')));
const total = coverage=>Object.values(coverage).reduce((sum,file)=>{
  const hits=Object.values(file.s);return {hit:sum.hit+hits.filter(n=>n>0).length,all:sum.all+hits.length};
},{hit:0,all:0});
const base=total(before),final=total(after);
console.log(`BASE statement coverage=${base.hit}/${base.all}`);
console.log(`FINAL statement coverage=${final.hit}/${final.all}`);
assert.ok(final.hit*base.all>=base.hit*final.all);
let missing=0,statements=0,functions=0;
for(const name of ['tertiary-attendance-policy.helper.ts','tertiary-attendance-prisma-policy.helper.ts','tertiary-attendance-prisma-sources.helper.ts']) {
  const found=Object.entries(after).filter(([path])=>path.endsWith('/'+name));
  assert.equal(found.length,1);
  const [,file]=found[0];
  for(const [id,hits] of Object.entries(file.s)) if(hits===0) {missing++;console.log(`UNCOVERED_STATEMENT ${name} ${JSON.stringify(file.statementMap[id])}`);}
  for(const [id,hits] of Object.entries(file.f)) if(hits===0) {missing++;console.log(`UNCOVERED_FUNCTION ${name} ${JSON.stringify(file.fnMap[id])}`);}
  statements+=Object.keys(file.s).length;functions+=Object.keys(file.f).length;
}
assert.equal(missing,0);
console.log(`PASS round7 changed coverage: statements=${statements}; functions=${functions}; uncovered changed statements=0; uncovered changed functions=0`);
