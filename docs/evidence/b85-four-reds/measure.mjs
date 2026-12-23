// Read-only measurement; never writes a generated file or runs a generator.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import { censusSources, ROOT } from '../../../scripts/lib/preflight-g3-4-census.mjs';
import { expectedColumns } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

const git = (...args) => execFileSync('git', args, {
  encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
});
const cataloguePath = 'backend/src/release-catalogue/release-catalogue.entries.ts';
const show = (ref, path) => git('show', `${ref}:${path}`);
function entries(source) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText, {
    module, exports: module.exports,
    require: (name) => { throw new Error(`unexpected catalogue import ${name}`); },
  });
  return module.exports.RELEASE_CATALOGUE_ENTRIES;
}
const current = censusSources();
console.log(`MEASURED G3.4 operations=${current.operations.length} tables=${current.tables.length}`);
for (const domain of ['academic', 'finance', 'identity-platform']) {
  console.log(`MEASURED G3.4 domain=${domain} tables=${current.tables.filter((r) => r.domain === domain).length}`);
}
const catalogue = entries(readFileSync(cataloguePath, 'utf8'));
const half = catalogue.slice(0, Math.floor(catalogue.length / 2));
const firstHalfSource = ts.createSourceFile('first-half.ts', readFileSync(
  'backend/src/common/tenancy/G3.3.first-half-operations.spec.ts', 'utf8',
), ts.ScriptTarget.Latest, true);
const notProvenDeclaration = firstHalfSource.statements.filter(ts.isVariableStatement)
  .flatMap((statement) => [...statement.declarationList.declarations])
  .find((declaration) => declaration.name.getText(firstHalfSource) === 'NOT_PROVEN');
assert.ok(notProvenDeclaration && ts.isObjectLiteralExpression(notProvenDeclaration.initializer));
const notProvenIds = new Set(notProvenDeclaration.initializer.properties.map((property) => property.name.text));
const notProvenCount = half.filter((entry) => notProvenIds.has(entry.catalogue_operation_id)).length;
console.log(`MEASURED G3.3 catalogue=${catalogue.length} first_half=${half.length} guard_decided=${half.length - notProvenCount} not_proven=${notProvenCount} boundary=${half.at(-1).catalogue_operation_id}`);
for (const entry of half.slice(-4)) console.log(`BOUNDARY ${entry.catalogue_operation_id} binding=${entry.binding}`);
for (const ref of ['2d5af8ecd9', 'f72f82cb42', 'ed8da46331']) {
  const historicalEntries = entries(show(ref, cataloguePath));
  const historicalHalf = historicalEntries.slice(0, Math.floor(historicalEntries.length / 2));
  console.log(`HISTORICAL_PARTITION ${ref} catalogue=${historicalEntries.length} first_half=${historicalHalf.length} boundary=${historicalHalf.at(-1).catalogue_operation_id}`);
}
for (const requirement of ['BP-TENANT-RESTRICT-001', 'BP-SESSION-CREATE-001', 'BP-ASSESSMENT-POLICY-001', 'BP-OPS-SIGNAL-001']) {
  const bound = catalogue.filter((entry) => entry.requirement_id === requirement);
  assert.ok(bound.length > 0, requirement);
  console.log(`BOUND_ROW ${requirement} ${bound.map((entry) => `${entry.catalogue_operation_id}=${entry.binding}`).join('; ')}`);
}

// Reuse the SAME census implementation with immutable historical file reads.
// Only the filesystem and catalogue-loader inputs are substituted; every
// discovery and coverage assertion in censusSources is retained.
const censusFunction = censusSources.toString();
for (const ref of ['2259dfdf57', '86ec3c0dc9']) {
  const paths = new Set(git('ls-tree', '-r', '--name-only', ref, '--', 'backend', 'scripts').trim().split('\n'));
  const cache = new Map();
  const read = (path) => {
    if (!cache.has(path)) cache.set(path, show(ref, path));
    return cache.get(path);
  };
  const historical = vm.runInNewContext(`(${censusFunction})()`, {
    assert, ts, ROOT, read, dirname, relative, resolve,
    expectedColumns,
    existsSync: (path) => paths.has(relative(ROOT, path)),
    loadCatalogueEntries: () => entries(read(cataloguePath)),
  });
  console.log(`HISTORICAL ${ref} operations=${historical.operations.length} tables=${historical.tables.length}`);
  const oldTables = new Set(historical.tables.map((row) => row.table));
  const added = current.tables.filter((row) => !oldTables.has(row.table));
  for (const row of added) {
    console.log(`ADDED_TABLE since=${ref} table=${row.table} source=${row.references[0].source} operations=${row.references[0].operations.join(',')}`);
  }
  const oldIds = new Set(historical.operations.map((operation) => operation.id));
  console.log(`ADDED_OPERATIONS since=${ref} ${current.operations.filter((operation) => !oldIds.has(operation.id)).map((operation) => operation.id).join(',')}`);
}
