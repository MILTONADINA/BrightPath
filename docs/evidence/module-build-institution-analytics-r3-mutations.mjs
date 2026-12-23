// Break-and-restore proofs for the Feature 63 definition ceremony (J117).
// Each mutant edits one source file, runs the one named test, and restores the
// original bytes. Run from anywhere: node <this file> <results.json>
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';

const root = fileURLToPath(new URL('../../', import.meta.url));
const src = 'backend/src/analytics/participation-definition-';
const service = `${src}lifecycle.service.ts`;
const helper = `${src}lifecycle.helper.ts`;
const port = `${src}approver.port.ts`;
const store = `${src}prisma.store.ts`;
const persistence = `${src}persistence.helper.ts`;
const unit = `${src}lifecycle.spec.ts`;
const stored = `${src}prisma.store.spec.ts`;
const scoped = `${src}scope.spec.ts`;
const probe = 'docs/evidence/module-build-institution-analytics-persistence-20261222.mjs';
const migration = 'supabase/migrations/20261222124000_participation_definition_lifecycle.sql';

const mutants = [];
/** `find` must occur at least `nth` times; the nth occurrence is replaced. */
function add(id, code, find, replace, spec, name, nth = 1) {
  mutants.push({ id, code, find, replace, spec, name, nth });
}

add('approver-draft', service, 'await this.assertApprover(scope, actorId);\n    assertDefinitionInput', 'assertDefinitionInput', unit, 'defaults to refusal');
add('approver-publish', service, 'await this.assertApprover(scope, actorId);\n    assertDefinitionEvidence', 'assertDefinitionEvidence', unit, 'defaults to refusal');
add('default-port', port, 'Promise.resolve(false)', 'Promise.resolve(true)', unit, 'binds the default refusing approver');
add('family', service, "'participation_indicator_definition',\n        actorId", "'recognition_definition' as 'participation_indicator_definition',\n        actorId", unit, 'binds the school, closed family');
add('self-service', service, 'draft.createdBy === actorId', 'draft.createdBy === null', unit, 'refuses self approval before publication');
add('input-at-service', service, '    assertDefinitionInput(input);\n', '', scoped, 'stores no draft');
add('evidence-at-service', service, '    assertDefinitionEvidence(evidence);\n', '', scoped, 'publishes nothing on blank approval evidence');
add('not-found', service, 'if (!draft)\n', 'if (draft === undefined)\n', unit, 'preserves an empty/not-found outcome');
add('intent-time', service, '!intentId || !Number.isFinite(now.getTime())', 'intentId === null', unit, 'refuses an absent intent or invalid evaluation timestamp');
add('blank-field', helper, "|| !value.trim()) throw invalid()", ') throw invalid()', unit, 'refuses malformed policy input');
add('window-bound', helper, 'input.windowDays > 366 ||', '', unit, 'refuses malformed policy input');
add('duplicate-input', helper, 'new Set(input.inputs).size !== input.inputs.length', 'false', unit, 'refuses malformed policy input');
add('end-after-start', helper, 'input.effectiveTo <= input.effectiveFrom', 'false', unit, 'refuses malformed policy input');
add('raw-count-only', helper, '  assertUsableDefinition(\n', '  Array.of(\n', unit, 'keeps the existing raw-count-only contract');

add('draft-changed-replay', store, 'throw conflict();\n          return', 'void 0;\n          return', stored, 'replays a draft intent only');
add('draft-replay', store, 'return { draftId: prior.id };', '', stored, 'replays a draft intent only');
add('base-required', store, 'if (!base) throw conflict();', '', stored, 'checks the supplied base');
add('base-approved', store, 'approved_by: { not: null },', '', scoped, 'refuses an unapproved definition as a correction base');
add('draft-audit', store, 'await writeAuditWithFact(', 'void (', stored, 'inserts a draft and uses');
add('self-store', store, 'if (draft.createdBy === publication.approvedBy) throw conflict();', '', stored, 'refuses a missing draft or self approval');
add('receipt-changed', store, '          receipt &&\n', "          Number('0') === 1 &&\n          receipt &&\n", stored, 'refuses changed publication intent semantics');
add('publish-replay', store, 'return { definitionId: existing.id, version', 'void { definitionId: existing.id, version', stored, 'replays after the effective window');
add('half-state', store, 'if (receipt || existing) throw conflict();', '', stored, 'refuses inconsistent existing definition/receipt state');
add('stale-base', store, '(latest?.id ?? null) !== draft.baseDefinitionId ||', '', stored, 'refuses a stale base or non-later correction');
add('later-correction', store, '(latest && latest.effective_from >= draft.effectiveFrom)', 'false', stored, 'refuses a stale base or non-later correction');
add('backdated', store, 'draft.effectiveFrom < publication.approvedAt', 'false', stored, 'refuses backdated publication');
add('append-version', store, '(latest?.version_no ?? 0) + 1', '1', stored, 'retains a prior version');
add('receipt-written', store, 'await tx.participation_definition_publications.create(', 'void (', stored, 'publishes by INSERT only');
add('publish-audit', store, 'await writeAuditWithFact(', 'void (', stored, 'publishes by INSERT only', 2);
add('draft-lock', store, '[scope.tenantId, scope.organizationId],', '[scope.tenantId],', scoped, 'serialises drafting per tenant and school');
add('publish-lock', store, '[scope.tenantId, scope.organizationId],', '[scope.tenantId],', scoped, 'serialises publication per tenant and school', 2);
add('stored-inputs', persistence, "row.inputs.some((value) => typeof value !== 'string')", 'false', stored, 'maps a populated read');

// One predicate at a time, per query family.
const onlySchool = 'organization_id: scope.organizationId';
const onlyTenant = 'tenant_id: scope.tenantId';
const reads = [
  ['draft-intent', 'where: { ...leaf, intent_id: draft.intentId }', '...leaf', 'does not replay the home draft intent', null],
  ['base', '              ...leaf,\n              id: draft.baseDefinitionId', '...leaf', 'cannot take a home definition as its correction base', null],
  ['find-draft', 'where: { ...definitionLeaf(scope), id: draftId }', '...definitionLeaf(scope)', 'reads no draft of the home school', null],
  ['publish-draft', 'where: { ...leaf, id: input.id }', '...leaf', 'cannot publish the home draft', null],
  ['receipt', 'where: { ...leaf, intent_id: publication.intentId }', '...leaf', null, 'do not claim the home publication intent'],
  ['existing', '{ where: { ...leaf, id: draft.id } }', '...leaf', null, 'do not count as the home definition'],
  ['latest', 'where: { ...leaf, code: draft.code }', '...leaf', null, 'do not set the home version number or base'],
];
for (const [query, find, spread, requester, holder] of reads) {
  for (const [column, kept, who] of [['tenant', onlySchool, 'another tenant'], ['school', onlyTenant, 'another school']]) {
    add(`${column}:${query}`, store, find, find.replace(spread, kept), scoped,
      requester ? `${who} ${requester}` : `rows held by ${who} ${holder}`);
  }
}
for (const [column, kept, who] of [['tenant', onlySchool, 'another tenant'], ['school', onlyTenant, 'another school']]) {
  add(`${column}:write-draft`, persistence, '    ...definitionLeaf(scope),\n    intent_id', `    ${kept},\n    intent_id`, scoped, `${who} does not replay the home draft intent`);
  add(`${column}:write-definition`, store, '...leaf,\n            id: draft.id,\n            code', `${kept},\n            id: draft.id,\n            code`, scoped, `rows held by ${who} do not set the home version number or base`);
  add(`${column}:write-receipt`, store, '...leaf,\n            id: draft.id,\n            intent_id', `${kept},\n            id: draft.id,\n            intent_id`, scoped, `rows held by ${who} do not set the home version number or base`);
}
add('tenant:draft-audit', store, 'tenant_id: scope.tenantId,', '', scoped, 'another tenant does not replay the home draft intent');
add('school:draft-audit', store, 'school_id: scope.organizationId,', '', scoped, 'another school does not replay the home draft intent');
add('tenant:publish-audit', store, 'tenant_id: scope.tenantId,', '', scoped, 'serialises publication per tenant and school', 2);
add('school:publish-audit', store, 'school_id: scope.organizationId,', '', scoped, 'serialises publication per tenant and school', 2);

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const report = join(tmpdir(), `j117-jest-${process.pid}.json`);

function jest(spec, name) {
  writeFileSync(report, '');
  const run = spawnSync('pnpm', ['exec', 'jest', spec.replace('backend/', ''), '--maxWorkers=2', '-t', escape(name), '--json', `--outputFile=${report}`], { cwd: join(root, 'backend'), encoding: 'utf8' });
  const result = JSON.parse(readFileSync(report, 'utf8'));
  const failed = result.testResults.flatMap((suite) => suite.assertionResults).filter((test) => test.status === 'failed');
  const loadError = result.numRuntimeErrorTestSuites > 0 || result.testResults.some((suite) => suite.assertionResults.length === 0);
  const detail = failed[0] ? stripVTControlCharacters(failed[0].failureMessages[0]).split('\n').filter((line) => line.trim() && !/^\s+at /.test(line)).slice(0, 3).map((line) => line.trim()).join(' ') : '';
  return { ok: run.status === 0, loadError, passed: result.numPassedTests, failed: result.numFailedTests, detail };
}

function database(args) {
  // `node --test <file> <flag>` never hands the flag to the file, so a mutant runs the file directly.
  const run = spawnSync('node', args.length ? [join(root, probe), ...args] : ['--test', join(root, probe)], { cwd: root, encoding: 'utf8' });
  const text = stripVTControlCharacters(run.stdout + run.stderr);
  const line = text.split('\n').find((entry) => /AssertionError|Missing expected|must/.test(entry)) ?? '';
  return { ok: run.status === 0, mutated: text.includes('J117 MUTATION ACTIVE'), detail: line.trim(), summary: text.split('\n').filter((entry) => /^ℹ (pass|fail) |^J117 /.test(entry)) };
}

// Optional second argument: comma-separated ids to rerun; other results in the file are kept.
const only = process.argv[3]?.split(',');
const wanted = (id) => !only || only.includes(id);
const results = [];
for (const mutant of mutants.filter((entry) => wanted(entry.id))) {
  const path = join(root, mutant.code);
  const original = readFileSync(path, 'utf8');
  let at = -1;
  for (let seen = 0; seen < mutant.nth; seen += 1) {
    at = original.indexOf(mutant.find, at + 1);
    if (at < 0) throw new Error(`${mutant.id}: anchor not found`);
  }
  let outcome;
  try {
    writeFileSync(path, original.slice(0, at) + mutant.replace + original.slice(at + mutant.find.length));
    outcome = jest(mutant.spec, mutant.name);
  } finally {
    writeFileSync(path, original);
  }
  const killed = !outcome.ok && !outcome.loadError && outcome.failed > 0;
  results.push({ id: mutant.id, code: mutant.code, spec: mutant.spec, name: mutant.name, killed, red: `${outcome.failed} failed: ${outcome.detail}` });
  console.log(`${killed ? 'RED ' : 'SURVIVED-OR-INVALID '}${mutant.id}`);
}
const greens = new Map();
for (const entry of results) {
  const key = `${entry.spec}::${entry.name}`;
  if (!greens.has(key)) {
    const outcome = jest(entry.spec, entry.name);
    greens.set(key, { ok: outcome.ok && outcome.passed > 0, line: `${outcome.passed} passed, ${outcome.failed} failed (restored)` });
  }
  entry.green = greens.get(key).line;
  if (!greens.get(key).ok) console.log(`GREEN-FAILED ${key}`);
}

const green = database([]);
for (const id of ['history', 'self-approval', 'leaf-fk', 'receipt-scope-fk', 'blank-reason', 'rls', 'grant'].filter((name) => wanted(`db:${name}`))) {
  const outcome = database([id === 'history' ? '--mutate-history-guard' : `--mutate=${id}`]);
  const killed = !outcome.ok && outcome.mutated;
  results.push({ id: `db:${id}`, code: migration, spec: probe, name: 'J117 whole-chain schema', killed, red: outcome.detail, green: `probe ${green.ok ? 'pass 1, fail 0' : 'FAILED'} (no mutant)` });
  console.log(`${killed ? 'RED ' : 'SURVIVED-OR-INVALID '}db:${id}`);
}

// Results of mutants that no longer exist are dropped.
const defined = new Set([...mutants.map((entry) => entry.id), ...['history', 'self-approval', 'leaf-fk', 'receipt-scope-fk', 'blank-reason', 'rls', 'grant'].map((name) => `db:${name}`)]);
const kept = only ? JSON.parse(readFileSync(process.argv[2], 'utf8')).filter((entry) => !wanted(entry.id) && defined.has(entry.id)) : [];
writeFileSync(process.argv[2], `${JSON.stringify([...kept, ...results], null, 1)}\n`);
const survivors = results.filter((entry) => !entry.killed).map((entry) => entry.id);
const redGreens = [...greens.values()].filter((entry) => !entry.ok).length + (green.ok ? 0 : 1);
console.log(`mutants ${results.length}; killed ${results.length - survivors.length}; survivors ${survivors.join(',') || 'none'}; failing greens ${redGreens}`);
process.exit(survivors.length || redGreens ? 1 : 0);
