// Source-bound component inventory, not a statement of adapter completeness.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const root = new URL('../../',import.meta.url);
const port=readFileSync(new URL('backend/src/tertiary-attendance/tertiary-attendance-store.port.ts',root),'utf8');
const methods=[...port.matchAll(/^  abstract (\w+)\(/gm)].map(m=>m[1]);
const implemented=new Set();
for(const component of ['history','batches','evidence','reads','policy','sources']) {
  const text=readFileSync(new URL(`backend/src/tertiary-attendance/tertiary-attendance-prisma-${component}.helper.ts`,root),'utf8');
  for(const m of text.matchAll(/^  async (\w+)\(/gm)) implemented.add(m[1]);
}
assert.equal(methods.length,25);
assert.match(port,/useClass: DisabledTertiaryAttendanceStore/);
const evidence=readFileSync(new URL('backend/src/tertiary-attendance/tertiary-attendance-evidence-flow.helper.ts',root),'utf8');
assert.match(evidence,/useClass: DisabledTertiaryAttendanceEvidenceStore/);
const complete=methods.filter(m=>implemented.has(m));
const remaining=methods.filter(m=>!implemented.has(m));
console.log(`PARTIAL base-port persistence components=${complete.length}/25; remaining=${remaining.length}; both bound providers remain disabled`);
for(const name of remaining) console.log(`NOT_BUILT ${name} backend/src/tertiary-attendance/tertiary-attendance-store.port.ts:${port.slice(0,port.indexOf(`  abstract ${name}(`)).split('\n').length}`);
console.log('PORT AttendanceNamedApprovers.isNamedApprover(schoolOrInstitutionId, family, personId); default RefusingAttendanceApprovers returns false; real grant/issuer binding remains shared-builder work');
const prior=execFileSync('git',['ls-tree','-r','--name-only','61f76c7407','--','supabase/migrations'],{encoding:'utf8'}).trim().split('\n');
for(const path of prior) {
  const atBase=execFileSync('git',['show',`61f76c7407:${path}`],{maxBuffer:8*1024*1024});
  assert.ok(atBase.equals(readFileSync(new URL(path,root))),`Existing migration changed: ${path}`);
}
console.log(`PASS existing migration immutability: ${prior.length} launch-base migration-tree files byte-identical`);
const boundaries=['backend/src/tertiary-attendance/*controller*','backend/src/tertiary-attendance/dto',
  'backend/src/attendance/dto','backend/src/tertiary-attendance/tertiary-attendance-store.port.ts',
  'backend/src/tertiary-attendance/tertiary-attendance-evidence-flow.helper.ts',
  'backend/src/tertiary-attendance/tertiary-attendance.module.ts',
  'backend/src/release-catalogue','backend/openapi.json','packages/shared','packages/dart-sdk'];
assert.equal(execFileSync('git',['diff','--name-only','61f76c7407','--',...boundaries],{encoding:'utf8'}),'');
console.log('NO_NEW_ENDPOINTS no controller, DTO, generated projection, release catalogue or provider binding changed');
