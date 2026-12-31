// Read-only source inventory plus a synthetic, in-process policy-family refusal probe.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { harness } from './tertiary-attendance-store-r6-harness.mjs';
const root = new URL('../../', import.meta.url);
const port = readFileSync(new URL('backend/src/tertiary-attendance/tertiary-attendance-store.port.ts', root), 'utf8');
const methods = [...port.matchAll(/^  abstract (\w+)\(/gm)].map(m => m[1]);
const implemented = new Set();
for (const component of ['history', 'batches', 'evidence', 'reads']) {
  const source = readFileSync(new URL(`backend/src/tertiary-attendance/tertiary-attendance-prisma-${component}.helper.ts`, root), 'utf8');
  for (const m of source.matchAll(/^  async (\w+)\(/gm)) implemented.add(m[1]);
}
assert.equal(methods.length, 25);
assert.match(port, /useClass: DisabledTertiaryAttendanceStore/);
const evidence = readFileSync(new URL('backend/src/tertiary-attendance/tertiary-attendance-evidence-flow.helper.ts', root), 'utf8');
assert.match(evidence, /useClass: DisabledTertiaryAttendanceEvidenceStore/);
const done = methods.filter(m => implemented.has(m));
const remaining = methods.filter(m => !implemented.has(m));
console.log(`PARTIAL base-port persistence components=${done.length}/${methods.length}; remaining=${remaining.length}; both bound providers remain disabled`);
console.log(`IMPLEMENTED ${done.join(', ')}`);
for (const name of remaining) {
  const line = port.slice(0, port.indexOf(`  abstract ${name}(`)).split('\n').length;
  console.log(`NOT_BUILT ${name} backend/src/tertiary-attendance/tertiary-attendance-store.port.ts:${line}`);
}
console.log('EXTENSIONS evidence nfcCard implemented; captureSessionFacts, commitCaptureRecord, captureRecord, appendCaptureCorrection, qrIssueContext, appendQrResponse, appendNfcReconciliation, revokeNfcCard not built');
const h = await harness();
try {
  await assert.rejects(h.db.query(`INSERT INTO tertiary_policy_versions(tenant_id,organization_id,policy_kind,version_no,status,body,published_by,intent_id)
    VALUES($1,$2,'attendance_session',1,'published','{}',$3,'policy-r6')`, [h.scope.tenantId, h.scope.organizationId, h.actor]), error => {
      console.log(`POLICY_SCHEMA_REFUSAL ${error.message}`);
      return /tertiary_policy_versions_policy_kind_check/.test(error.message);
    });
  console.log('BLOCKED attendance policy family is not in the existing published-policy CHECK; committed migration remains immutable and no new migration timestamp is in this lane');
} finally { await h.prisma.$disconnect(); await h.pool.end(); await h.db.close(); }
