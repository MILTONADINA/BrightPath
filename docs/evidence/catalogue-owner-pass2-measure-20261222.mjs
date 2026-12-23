// Read-only source census. Never regenerates the retained operation inventory.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadCatalogueEntries } from '../../scripts/check-release-catalogue.mjs';

const entries = loadCatalogueEntries(resolve('backend/src/release-catalogue/release-catalogue.entries.ts'));
const ids = [
  'identity.self.roles.read',
  'identity.self.password_status.read',
  'platform.tenant.restrict',
  'platform.tenant.restriction_lift',
  'operations.signal.journey.read',
];
assert.equal(new Set(entries.map((entry) => entry.catalogue_operation_id)).size, entries.length);
console.log(`MEASURED release_catalogue_operations=${entries.length} method=loadCatalogueEntries`);
for (const id of ids) {
  const matching = entries.filter((entry) => entry.catalogue_operation_id === id);
  assert.equal(matching.length, 1, id);
  console.log(`OPERATION ${id} requirement=${matching[0].requirement_id} binding=${matching[0].binding}`);
}
for (const path of [
  'supabase/migrations/tests/preflight-g3-4.helper.mjs',
  'scripts/run-preflight-g3-4-postgres.mjs',
]) {
  const source = readFileSync(path, 'utf8');
  const operations = [...source.matchAll(/assert\.equal\(census\.operations\.length, (\d+)\);/g)];
  const tables = [...source.matchAll(/assert\.equal\(census\.tables\.length, (\d+)\);/g)];
  assert.equal(operations.length, 1, path);
  assert.equal(tables.length, 1, path);
  console.log(`PIN ${path} operations=${operations[0][1]} tables=${tables[0][1]} measured_operations=${entries.length}`);
}
