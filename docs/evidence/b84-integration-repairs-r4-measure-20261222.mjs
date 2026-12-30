// Read-only integration receipt: no inventory, ratchet, database or network writes.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import { loadCatalogueEntries } from '../../scripts/check-release-catalogue.mjs';
import { enumerateOperations } from '../../scripts/generate-operation-catalogue.mjs';

const base = 'ed5937c163dd879a66040f635dde12784d15d041';
const before = process.argv.includes('--before');
const read = (path) => readFileSync(path, 'utf8');
const show = (ref, path) => execFileSync('git', ['show', `${ref}:${path}`], {
  encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
});
const path = 'backend/src/release-catalogue/release-catalogue.entries.ts';
const oldModule = { exports: {} };
vm.runInNewContext(ts.transpileModule(show(base, path), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText, { module: oldModule, exports: oldModule.exports,
  require: (name) => { throw new Error(`unexpected runtime import ${name}`); } });
const oldEntries = oldModule.exports.RELEASE_CATALOGUE_ENTRIES;
const entries = loadCatalogueEntries(resolve(path));
assert.equal(new Set(entries.map((entry) => entry.catalogue_operation_id)).size, entries.length);
const added = entries.filter((entry) => !oldEntries.some((old) =>
  old.catalogue_operation_id === entry.catalogue_operation_id));
const removed = oldEntries.filter((old) => !entries.some((entry) =>
  old.catalogue_operation_id === entry.catalogue_operation_id));
assert.equal(removed.length, 0);
for (const old of oldEntries) {
  assert.equal(JSON.stringify(entries.find((entry) =>
    entry.catalogue_operation_id === old.catalogue_operation_id)), JSON.stringify(old));
}
console.log(`MEASURED operations_old=${oldEntries.length} operations_current=${entries.length} added=${added.length} removed=${removed.length}`);
const compiledCandidates = enumerateOperations().filter((operation) =>
  operation.surface === 'backend-http' &&
  operation.id !== 'backend:DELETE /api/v1/admin/test-data/cleanup');
const typed = entries.filter((entry) => entry.operation_class !== 'GENERIC_SYNC' &&
  !['meta.health.liveness', 'meta.health.readiness'].includes(entry.catalogue_operation_id));
console.log(`MEASURED compiled_candidates=${compiledCandidates.length} typed_non_generic_non_probe=${typed.length} method=static_inventory_minus_dev_only_cleanup actual_graph_check=G5_5`);
console.log(`MEASURED operation_classes=${JSON.stringify(Object.fromEntries([...new Set(entries.map((entry) => entry.operation_class))].map((klass) => [klass, entries.filter((entry) => entry.operation_class === klass).length])))}`);
const binding = 'GET /api/v1/academic-publication/policy/current';
if (!before) {
  assert.equal(added.length, 1);
  assert.equal(added[0].binding, binding);
  assert.equal(added[0].requirement_id, 'BP-ASSESSMENT-POLICY-001');
  assert.equal(added[0].scope_kind, 'TENANT_SCHOOL');
  assert.equal(added[0].effect_class, 'NONE');
  console.log(`ENTRY id=${added[0].catalogue_operation_id} binding=${binding} scope=${added[0].scope_kind} effect=${added[0].effect_class}`);
}
for (const file of ['supabase/migrations/tests/preflight-g3-4.helper.mjs', 'scripts/run-preflight-g3-4-postgres.mjs']) {
  const old = /assert\.equal\(census\.operations\.length, (\d+)\)/.exec(show(base, file))[1];
  const current = /assert\.equal\(census\.operations\.length, (\d+)\)/.exec(read(file))[1];
  const tables = /assert\.equal\(census\.tables\.length, (\d+)\)/.exec(read(file))[1];
  if (!before && !process.argv.includes('--measure')) assert.equal(Number(current), entries.length);
  console.log(`PIN ${file} old=${old} new=${current} measured_operations=${entries.length} tables_unchanged=${tables}`);
}
const baselinePath = 'backend/release-catalogue-unmapped.baseline';
const baseline = read(baselinePath);
assert.equal(baseline, show(base, baselinePath));
assert.equal(baseline.split('\n').includes(binding), false);
console.log('BASELINE_DELTA removed=0 added=0 current_policy_line_absent=true');

function routes(source, file) {
  const sf = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const result = [];
  for (const declaration of sf.statements.filter(ts.isClassDeclaration)) {
    const decorators = (node) => (ts.getDecorators(node) ?? []).map((d) => d.expression)
      .filter(ts.isCallExpression);
    const controller = decorators(declaration).find((call) => call.expression.getText(sf) === 'Controller');
    if (!controller) continue;
    const prefix = controller.arguments[0].text;
    for (const method of declaration.members.filter(ts.isMethodDeclaration)) {
      for (const call of decorators(method)) {
        const verb = call.expression.getText(sf).toUpperCase();
        if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'].includes(verb)) continue;
        const suffix = call.arguments[0]?.text ?? '';
        result.push(`${verb} /api/v1/${prefix}/${suffix}`.replace(/\/$/, ''));
      }
    }
  }
  return result.sort();
}
for (const file of ['backend/src/finance/finance-students.controller.ts', 'backend/src/settings/settings.controller.ts']) {
  const old = routes(show('7f92c3c9d43ec8bbc4dce826f84792519215db7b', file), file);
  const current = routes(read(file), file);
  assert.deepEqual(current, old);
  console.log(`SIBLING_ROUTES ${file} before=${old.length} current=${current.length} added=0 removed=0`);
}
const triagePath = 'scripts/tenancy-blindspot-triage.md';
// The checker is a CLI with an unconditional main call: never import it here.
// This receipt reviews the exact citation delta; the full checker runs separately.
const parseTriage = (source) => source.split('\n').map((line) => line.trim())
  .filter((line) => line.startsWith('TENANCY-')).map((line) => {
    const match = /^(TENANCY-00[123]\|[^|\n]+\|[^|\n]+\|[^|\n]+) \| ([A-Z_]+) \| (.+)$/.exec(line);
    assert.ok(match, 'triage row grammar');
    return { identity: match[1], class: match[2], reason: match[3].trim() };
  });
const oldTriage = parseTriage(show(base, triagePath));
const triage = parseTriage(read(triagePath));
assert.equal(triage.length, oldTriage.length);
for (let i = 0; i < triage.length; i++) {
  assert.equal(triage[i].identity, oldTriage[i].identity);
  assert.equal(triage[i].class, oldTriage[i].class);
  assert.equal(triage[i].reason.replace(/:\d+\b/g, ':LINE'), oldTriage[i].reason.replace(/:\d+\b/g, ':LINE'));
}
const identity = 'TENANCY-001|backend/src/finance/finance-students.service.ts|profiles.findUnique|where:id';
const oldRow = oldTriage.find((row) => row.identity === identity);
const row = triage.find((item) => item.identity === identity);
const servicePath = identity.split('|')[1];
const service = read(servicePath).split('\n');
const queryLine = service.findIndex((line) => line.includes('this.prisma.profiles.findUnique(')) + 1;
assert.equal(queryLine, 35);
assert.ok(oldRow.reason.startsWith(`${servicePath}:30 `));
assert.ok(row.reason.startsWith(`${servicePath}:${before ? 30 : queryLine} `));
assert.equal(triage.filter((item, i) => item.reason !== oldTriage[i].reason).length, before ? 0 : 1);
console.log(`TENANCY_CITATION old=30 current=${before ? 30 : queryLine} query_line=${queryLine} rows_old=${oldTriage.length} rows_current=${triage.length} identities_classes_rationales_unchanged=true`);
const digest = createHash('sha256').update(JSON.stringify(triage)).digest('hex');
console.log(`TENANCY_REVIEW required_TRIAGE_SHA256=${digest}`);
for (const file of ['scripts/tenancy-invariants-baseline.json', 'scripts/tenancy-identity-lifecycle-allowlist.json', 'scripts/check-tenancy-invariants.mjs']) {
  assert.equal(read(file), show(base, file));
}
console.log('TENANCY_BASELINE_AND_ALLOWLIST unchanged=true checker_unchanged=true');
console.log('PASS read-only integration delta and citation review');
