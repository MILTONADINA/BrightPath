// Read-only scope and inventory handoff, derived from the current source tree.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { isDeepStrictEqual } from 'node:util';
import { buildInventories, withoutLines } from '../../scripts/lib/security-inventory-scan.mjs';

const root = new URL('../../', import.meta.url);
const require = createRequire(new URL('backend/package.json', root));
const ts = require('typescript');
function methods(path, className) {
  const text = readFileSync(new URL(path, root), 'utf8');
  const ast = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
  const klass = ast.statements.find(node => ts.isClassDeclaration(node) && node.name?.text === className);
  assert.ok(klass, className);
  return klass.members.filter(ts.isMethodDeclaration).map(node => node.name.getText(ast));
}
const port = methods('backend/src/tertiary-attendance/tertiary-attendance-store.port.ts', 'TertiaryAttendanceStore');
const implemented = methods('backend/src/tertiary-attendance/tertiary-attendance-prisma-history.helper.ts', 'PrismaTertiaryAttendanceHistory');
const missing = port.filter(method => !implemented.includes(method));
assert.deepEqual(implemented, ['sessionHistory', 'appendSessionVersion']);
const provider = readFileSync(new URL('backend/src/tertiary-attendance/tertiary-attendance-store.port.ts', root), 'utf8');
assert.match(provider, /useClass: DisabledTertiaryAttendanceStore/);
console.log(`PARTIAL: history component implements ${implemented.length}/${port.length} base-port methods; bound provider remains DisabledTertiaryAttendanceStore`);
console.log(`NOT BUILT base-port methods: ${missing.join(', ')}`);
console.log('NOT BUILT capture extension, evidence adapter, development/test binding and every-port-method persistence tests');
const { crypto } = buildInventories();
const stored = JSON.parse(readFileSync(new URL('docs/security/inventories/crypto-inventory.json', root), 'utf8'));
const before = withoutLines(stored);
const after = withoutLines(crypto);
console.log(`Crypto inventory current=${isDeepStrictEqual(before, after)}; committed totals=${JSON.stringify(before.totals)}; generated totals=${JSON.stringify(after.totals)}`);
for (const row of after.files) {
  const prior = before.files.find(item => item.file === row.file);
  if (!isDeepStrictEqual(prior, row)) console.log(`Crypto inventory changed entry: ${JSON.stringify(row)}`);
}
for (const row of before.files) {
  if (!after.files.some(item => item.file === row.file)) console.log(`Crypto inventory removed entry: ${row.file}`);
}
console.log(`Scope report source root: ${fileURLToPath(root)}`);
