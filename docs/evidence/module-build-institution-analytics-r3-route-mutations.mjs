// Break-and-restore proofs for the ceremony routes (Feature 63 FR-017, FR-018).
// node <this file> <results.json>
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';

const root = fileURLToPath(new URL('../../', import.meta.url));
const src = 'backend/src/analytics/participation-definition';
const service = `${src}-lifecycle.service.ts`;
const port = `${src}-approver.port.ts`;
const reads = `${src}-reads.helper.ts`;
const request = `${src}-request.helper.ts`;
const dto = 'backend/src/analytics/dto/participation-definition.dto.ts';
const routes = `${src}.controller.spec.ts`;
const unit = `${src}-lifecycle.spec.ts`;

const mutants = [];
function add(id, code, find, replace, spec, name, nth = 1) {
  mutants.push({ id, code, find, replace, spec, name, nth });
}
const onlySchool = 'organization_id: scope.organizationId';
const onlyTenant = 'tenant_id: scope.tenantId';

add('named-code', service, 'code: named', 'code: !named', routes, 'tells a refused caller whether an approver is named');
add('default-directory', port, 'Promise.resolve(false)', 'Promise.resolve(true)', unit, 'binds the default refusing approver', 2);
add('list-drafts-approver', service, 'await this.assertApprover(scope, actorId);\n    return this.store.listDrafts', 'return this.store.listDrafts', routes, 'tells a refused caller whether an approver is named');
add('list-versions-approver', service, 'await this.assertApprover(scope, actorId);\n    return this.store.listVersions', 'return this.store.listVersions', routes, 'tells a refused caller whether an approver is named');
add('school-check', request, '  await assertSchoolOfTenant(prisma, scope);\n', '', routes, 'answers 404 for a school of another tenant');
add('school-check-tenant', reads, 'where: definitionLeaf(scope),', `where: { ${onlySchool} },`, routes, 'answers 404 for a school of another tenant');
add('school-check-school', reads, 'where: definitionLeaf(scope),', `where: { ${onlyTenant} },`, routes, 'answers 404 for a school of another tenant');
for (const [column, kept] of [['tenant', onlySchool], ['school', onlyTenant]]) {
  add(`${column}:draft-list`, reads, 'where: leaf,', `where: { ${kept} },`, routes, 'pages drafts of one school only');
  add(`${column}:draft-receipts`, reads, 'where: { ...leaf, id: { in:', `where: { ${kept}, id: { in:`, routes, 'pages drafts of one school only');
  add(`${column}:draft-cursor`, reads, 'where: { ...leaf, id },', `where: { ${kept}, id },`, routes, 'refuses a cursor from outside the school');
  add(`${column}:version-cursor`, reads, 'where: { ...where, id },', `where: { ${kept}, id },`, routes, 'refuses a cursor from outside the school');
  add(`${column}:version-list`, reads, '...definitionLeaf(scope), approved_by', `${kept}, approved_by`, routes, 'lists approved versions of one school only');
}
add('unapproved-hidden', reads, ', approved_by: { not: null } };', ' };', routes, 'lists approved versions of one school only');
add('default-page', reads, 'const DEFAULT_PAGE = 25;', 'const DEFAULT_PAGE = 50;', routes, 'drafts, lists as DRAFT');
add('status', reads, 'published.has(row.id)', 'published.has("")', routes, 'drafts, lists as DRAFT');
add('page-cap', dto, '@Max(100)\n  limit', '@Max(1000)\n  limit', routes, 'rejects a missing school selector and an oversized page');
add('intent-case', dto, '@LowerCase()\n  intent_id', 'intent_id', routes, 'keeps one intent when a retry changes the letter case');

// FR-019: insight source and unmeasured rates.
const gemini = 'backend/src/analytics/insights-gemini.service.ts';
const data = 'backend/src/analytics/insights-tenant-data.helper.ts';
const insightService = 'backend/src/analytics/insights.service.ts';
const honesty = 'backend/src/analytics/insights-honesty.spec.ts';
add('insight-ai-source', gemini, "      source: 'AI',\n", '', honesty, 'labels a model answer AI');
add('insight-rules-source', gemini, "return insights.map((insight) => ({ ...insight, source: 'RULES' }));", "return insights.map((insight) => ({ ...insight, source: 'AI' }));", honesty, 'labels the rule-based fallback RULES');
add('insight-unavailable-source', insightService, "source: 'UNAVAILABLE',", "source: 'RULES',", honesty, 'labels the placeholder UNAVAILABLE');
add('insight-null-attendance', gemini, 'd.attendanceRate !== null && ', '', honesty, 'never states an unmeasured attendanceRate');
add('insight-null-collection', gemini, 'd.collectionRate !== null && ', '', honesty, 'never states an unmeasured collectionRate');
add('insight-on-track', gemini, '? \'Not enough records to assess\'', "? 'School performance is on track'", honesty, 'never states an unmeasured avgScore');
add('insight-absent-average', gemini, "d.avgScore === null ? '' : ", '', honesty, 'keeps a finding on a measured figure');
add('data-attendance', data, ': null; // FR-019', ': 0; // FR-019', honesty, 'reads rates with no records behind them');
add('data-average', data, 'gradeStats._avg.percentage || 0)) : null;', 'gradeStats._avg.percentage || 0)) : 0;', honesty, 'reads rates with no records behind them');
add('data-collection', data, ": null,\n    totalInvoiced", ": 0,\n    totalInvoiced", honesty, 'reads rates with no records behind them');

// The release refusal is the existing global guard; breaking it must be seen.
add('release-refusal', 'backend/src/common/guards/release-admission.guard.ts', 'if (!isReleaseRestrictedRuntime(process.env)) return true;', 'return true;', routes, 'in a release runtime');

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const report = join(tmpdir(), `j117-routes-${process.pid}.json`);
function jest(spec, name) {
  writeFileSync(report, '');
  const run = spawnSync('pnpm', ['exec', 'jest', spec.replace('backend/', ''), '--maxWorkers=2', '-t', escape(name), '--json', `--outputFile=${report}`], { cwd: join(root, 'backend'), encoding: 'utf8' });
  const result = JSON.parse(readFileSync(report, 'utf8'));
  const failed = result.testResults.flatMap((suite) => suite.assertionResults).filter((test) => test.status === 'failed');
  const loadError = result.numRuntimeErrorTestSuites > 0 || result.testResults.some((suite) => suite.assertionResults.length === 0);
  const detail = failed[0] ? stripVTControlCharacters(failed[0].failureMessages[0]).split('\n').filter((line) => line.trim() && !/^\s+at /.test(line)).slice(0, 3).map((line) => line.trim()).join(' ') : '';
  return { ok: run.status === 0, loadError, passed: result.numPassedTests, failed: result.numFailedTests, detail };
}

// Optional second argument: an id prefix to rerun; other results are kept.
const only = process.argv[3];
const results = [];
for (const mutant of mutants.filter((entry) => !only || only.split(',').some((prefix) => entry.id.startsWith(prefix)))) {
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
}
const ran = new Set(results.map((entry) => entry.id));
const kept = only ? JSON.parse(readFileSync(process.argv[2], 'utf8')).filter((entry) => !ran.has(entry.id)) : [];
writeFileSync(process.argv[2], `${JSON.stringify([...kept, ...results], null, 1)}\n`);
const survivors = results.filter((entry) => !entry.killed).map((entry) => entry.id);
const redGreens = [...greens.values()].filter((entry) => !entry.ok).length;
console.log(`mutants ${results.length}; killed ${results.length - survivors.length}; survivors ${survivors.join(',') || 'none'}; failing greens ${redGreens}`);
process.exit(survivors.length || redGreens ? 1 : 0);
