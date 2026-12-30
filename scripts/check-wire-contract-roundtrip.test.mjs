// Hostile fixtures for scripts/check-wire-contract-roundtrip.mjs (INV-VERIFY-078, gate [93]).
// Passes on good input; fails on each defect class; fails on an empty input.
import { mkdtempSync } from './test-temp-root.mjs';
import { test } from 'node:test';
import { fixtureRestoreProof } from './revert-proof-fixture.mjs';

test('G6.2 wire disk fixture rejects a stale projection and restores', (t) => {
  const clean = good();
  const violating = structuredClone(clean);
  violating.committed.mapped = [{ ...mapping, property: 'renamed' }];
  fixtureRestoreProof(t, 'wire-contract-roundtrip', violating, clean, evaluate);
});
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluate, updateBaseline } from './check-wire-contract-roundtrip.mjs';
import { buildInventory } from './lib/wire-contract-inventory.mjs';

const mapping = { model: 'invoices', field: 'amount', kind: 'Decimal', dto: 'D', property: 'amount' };
const un = (model, field) => ({ model, field, kind: 'Date', serializer: 'backend/src/x.ts:1' });

function good() {
  const fresh = {
    totals: { fields: 3, decimal: 1, date: 2, mappedFields: 1, mappings: 1, unmapped: 2 },
    mapped: [mapping],
    unmapped: [un('a', 'x'), un('b', 'y')],
  };
  return {
    fresh,
    committed: JSON.parse(JSON.stringify(fresh)),
    baseline: {
      inventoryFloor: 3, mappedFloor: 1, unmapped: ['a.x', 'b.y'], knownMismatches: [],
    },
  };
}
const fails = (input, needle) => {
  const out = evaluate(input);
  assert.ok(out.length > 0, 'expected a failure');
  if (needle) assert.ok(out.some((f) => f.includes(needle)), `no failure containing "${needle}" in ${JSON.stringify(out)}`);
};

test('good input passes', () => assert.deepEqual(evaluate(good()), []));

test('empty inventory (zero fields, no mapping) fails closed', () => {
  const g = good();
  g.fresh = { totals: { fields: 0, mappedFields: 0, unmapped: 0 }, mapped: [], unmapped: [] };
  g.committed = JSON.parse(JSON.stringify(g.fresh));
  fails(g, 'empty walk');
});

test('zero mapped fields fails even when the field count is fine', () => {
  const g = good();
  g.fresh.mapped = [];
  g.fresh.totals.mappedFields = 0;
  g.fresh.unmapped = [un('a', 'x'), un('b', 'y'), un('c', 'z')];
  g.fresh.totals.unmapped = 3;
  g.committed = JSON.parse(JSON.stringify(g.fresh));
  fails(g, 'empty mapping');
});

test('fields total below the floor fails', () => {
  const g = good();
  g.baseline.inventoryFloor = 4;
  fails(g, 'inventory floor');
});

test('mapped fields below the floor fails', () => {
  const g = good();
  g.baseline.mappedFloor = 2;
  fails(g, 'mapped floor');
});

test('a new unmapped field not in the baseline fails (the list may only shrink)', () => {
  const g = good();
  g.baseline.unmapped = ['a.x'];
  fails(g, 'new unmapped field not in baseline: b.y');
});

test('a baseline entry that is no longer unmapped must be removed', () => {
  const g = good();
  g.baseline.unmapped = ['a.x', 'b.y', 'gone.field'];
  fails(g, 'gone.field');
});

test('a stale committed inventory fails', () => {
  const g = good();
  g.committed.mapped = [{ ...mapping, property: 'renamed' }];
  fails(g, 'stale');
});

test('a missing committed inventory fails', () => {
  const g = good();
  g.committed = null;
  fails(g, 'missing or malformed');
});

test('a missing or malformed baseline fails', () => {
  const g = good();
  g.baseline = null;
  fails(g, 'baseline is missing');
  const h = good();
  h.baseline.knownMismatches = 'none';
  fails(h, 'baseline is missing');
});

test('a zero floor in the baseline fails (it would certify an empty walk)', () => {
  const g = good();
  g.baseline.inventoryFloor = 0;
  fails(g, 'floors must be positive');
});

test('an unparseable regenerated inventory fails', () => {
  const g = good();
  g.fresh = null;
  fails(g, 'regenerated inventory');
});

test('inconsistent totals fail', () => {
  const g = good();
  g.fresh.totals.mappedFields = 2;
  g.committed = JSON.parse(JSON.stringify(g.fresh));
  fails(g, 'inconsistent');
});

// --update goes only through scripts/shrink-only-ratchet.mjs: the helper, not
// private code, refuses growth.
function baselineFile(baseline) {
  const path = join(mkdtempSync(join(tmpdir(), 'wire-baseline-')), 'wire-contract-baseline.json');
  writeFileSync(path, `${JSON.stringify(baseline, null, 2)}\n`);
  return path;
}
const reviewed = (over = {}) => ({
  inventoryFloor: 3, mappedFloor: 1, unmapped: ['a.x', 'b.y'], knownMismatches: [], ...over,
});
const update = (baseline, mutate = () => {}, knownMismatches = baseline.knownMismatches) => {
  const fresh = good().fresh;
  mutate(fresh);
  const baselinePath = baselineFile(baseline);
  const before = readFileSync(baselinePath, 'utf8');
  return { baselinePath, before, run: () => updateBaseline({ baselinePath, fresh, knownMismatches }) };
};

test('--update lowers the unmapped list and keeps the baseline parseable', () => {
  const u = update(reviewed({ unmapped: ['a.x', 'b.y', 'c.z'] }));
  const out = u.run();
  assert.equal(out.changed, true);
  const after = JSON.parse(readFileSync(u.baselinePath, 'utf8'));
  assert.deepEqual(after.unmapped, ['a.x', 'b.y']);
  assert.deepEqual(evaluate({ ...good(), baseline: after }), []);
});

test('--update on an equal baseline is a byte-for-byte no-op', () => {
  const u = update(reviewed());
  assert.equal(u.run().changed, false);
  assert.equal(readFileSync(u.baselinePath, 'utf8'), u.before);
});

test('--update refuses to grow the unmapped list (helper refusal, file untouched)', () => {
  const u = update(reviewed({ unmapped: ['a.x'] }));
  assert.throws(u.run, /refusing baseline growth.*unmapped b\.y grew 0 -> 1/);
  assert.equal(readFileSync(u.baselinePath, 'utf8'), u.before);
});

test('--update refuses to re-add a field already removed from the unmapped list', () => {
  const u = update(reviewed({ unmapped: ['b.y'] }), (fresh) => { fresh.unmapped = [un('a', 'x'), un('b', 'y')]; });
  assert.throws(u.run, /unmapped a\.x grew 0 -> 1/);
  assert.equal(readFileSync(u.baselinePath, 'utf8'), u.before);
});

test('--update refuses to add a known mismatch', () => {
  const u = update(reviewed(), () => {}, ['invoices.amount']);
  assert.throws(u.run, /known mismatch invoices\.amount grew 0 -> 1/);
  assert.equal(readFileSync(u.baselinePath, 'utf8'), u.before);
});

test('--update refuses a measured total below a reviewed floor', () => {
  const u = update(reviewed({ inventoryFloor: 4 }));
  assert.throws(u.run, /inventoryFloor fell 4 -> 3/);
  assert.equal(readFileSync(u.baselinePath, 'utf8'), u.before);
});

test('--update refuses a missing or malformed baseline instead of creating one', () => {
  const u = update(reviewed());
  writeFileSync(u.baselinePath, '{"unmapped":[]}\n');
  assert.throws(u.run, /reviewed baseline is malformed/);
  assert.throws(() => updateBaseline({
    baselinePath: join(tmpdir(), 'wire-baseline-does-not-exist.json'), fresh: good().fresh, knownMismatches: [],
  }), /cannot read an existing reviewed baseline/);
});

test('a hand-edited larger baseline fails the check', () => {
  const g = good();
  g.baseline.unmapped = ['a.x', 'b.y', 'extra.field'];
  fails(g, 'extra.field');
  const h = good();
  h.baseline.inventoryFloor = 99;
  fails(h, 'inventory floor');
});

test('F5: floors hand-lowered below the measured totals fail (a floor may only rise)', () => {
  const g = good();
  g.baseline.inventoryFloor = 1;
  g.baseline.mappedFloor = 1;
  fails(g, 'inventoryFloor 1 is below the measured 3');
  const h = good();
  h.baseline.inventoryFloor = 3;
  h.baseline.mappedFloor = 0 + 1;
  h.fresh.totals.mappedFields = 1;
  assert.deepEqual(evaluate(h), []);
  const m = good();
  m.fresh.mapped = [mapping, { ...mapping, field: 'b' }];
  m.fresh.totals = { ...m.fresh.totals, fields: 4, mappedFields: 2 };
  m.fresh.unmapped = [un('a', 'x'), un('b', 'y')];
  m.committed = JSON.parse(JSON.stringify(m.fresh));
  m.baseline.inventoryFloor = 4;
  m.baseline.mappedFloor = 1;
  fails(m, 'mappedFloor 1 is below the measured 2');
});

// Reviewed renames (ledger BM-201): a column published under another name is
// mapped only on the evidence a same-name field needs.
const RENAME = {
  model: 'intents',
  column: 'answered_effective_to',
  published_as: 'effective_to',
  handlers: ['AController.draft'],
  dto: 'ViewDto',
  also_published_by: [],
  reason: 'replay storage answered as effective_to',
  ledger: 'BM-201',
  review_file: 'merge-receipts/verifier-wire-contract-rename.json',
};
const dateField = (name) => ({ name, kind: 'scalar', type: 'DateTime', isRequired: false, isList: false });
function renamed(renames, {
  dtoProps = ['effective_to'], read = 'this.prisma.intents.findFirst()', ownName = false,
} = {}) {
  const root = mkdtempSync(join(tmpdir(), 'wire-rename-'));
  const src = join(root, 'backend/src');
  mkdirSync(src, { recursive: true });
  const props = [...dtoProps, ...(ownName ? ['answered_effective_to'] : [])];
  writeFileSync(join(src, 'view.dto.ts'), `export class ViewDto {\n${props.map((n) => `  @ApiProperty() ${n}!: string;`).join('\n')}\n}\n`);
  writeFileSync(join(src, 'a.service.ts'), `const helper = (p) => p.intents.findFirst();\nexport class AService {\n  draft() { return ${read}; }\n  other() { return this.prisma.versions.findFirst(); }\n}\n`);
  writeFileSync(join(src, 'a.controller.ts'), 'export class AController {\n  constructor(private readonly s: AService) {}\n  @ProjectResponseOnto(ViewDto) draft() { return this.s.draft(); }\n  @ProjectResponseOnto(ViewDto) other() { return this.s.other(); }\n}\n');
  const fresh = buildInventory({
    repoRoot: root,
    dmmfModels: [
      { name: 'ledger', dbName: null, fields: [dateField('effective_to')] },
      { name: 'intents', dbName: null, fields: [dateField('answered_effective_to'), dateField('expires_on')] },
      { name: 'versions', dbName: null, fields: [dateField('effective_to'), dateField('effective_from'),
        { name: 'rule_ref', kind: 'scalar', type: 'String', isRequired: true, isList: false },
        { name: 'posted_at', kind: 'scalar', type: 'DateTime', isRequired: true, isList: false }] },
    ],
    schemaText: 'model intents {\n  answered_effective_to DateTime? @db.Date\n  expires_on DateTime? @db.Date\n}\nmodel ledger {\n  effective_to DateTime? @db.Date\n}\nmodel versions {\n  effective_to DateTime? @db.Date\n  effective_from DateTime? @db.Date\n}\n',
    openapi: { components: { schemas: { ViewDto: { properties: Object.fromEntries(props.map((n) => [n, { type: 'string', format: 'date' }])) } } } },
    renames,
  });
  return {
    fresh,
    failures: evaluate({
      fresh,
      committed: JSON.parse(JSON.stringify(fresh)),
      baseline: {
        inventoryFloor: fresh.totals.fields,
        mappedFloor: fresh.totals.mappedFields || 1,
        unmapped: fresh.unmapped.map((u) => `${u.model}.${u.field}`),
        knownMismatches: [],
      },
    }),
  };
}
const renameFails = (out, needle) => assert.ok(
  out.failures.some((f) => f.includes(needle)),
  `no failure containing "${needle}" in ${JSON.stringify(out.failures)}`,
);
const isMapped = (out) => out.fresh.mapped.some((m) => m.model === 'intents' && m.field === 'answered_effective_to');

test('rename: a reviewed entry with the full evidence counts the column as mapped', () => {
  const both = 'this.prisma.intents.findFirst() ?? this.prisma.versions.findFirst()';
  const out = renamed([{ ...RENAME, also_published_by: ['versions.effective_to'] }], { read: both });
  assert.equal(isMapped(out), true);
  assert.equal(out.fresh.mapped.find((m) => m.model === 'intents').property, 'effective_to');
  assert.equal(out.fresh.mapped.some((m) => m.model === 'versions'), true);
  assert.deepEqual(out.failures.filter((f) => f.includes('rename')), []);
  assert.equal(isMapped(renamed([], { read: both })), false);
});

test('rename fails when no reached handler DTO declares the published property', () => {
  const out = renamed([RENAME], { dtoProps: ['something_else'] });
  renameFails(out, 'does not publish "effective_to"');
  assert.equal(isMapped(out), false);
});

test('rename fails when the service class does not reach the model (no helper following)', () => {
  const out = renamed([RENAME], { read: 'helper(this.prisma)' });
  renameFails(out, 'does not reach prisma.intents');
  assert.equal(isMapped(out), false);
});

test('rename fails on a model or a column that does not exist', () => {
  renameFails(renamed([{ ...RENAME, model: 'gone' }]), 'model gone does not exist');
  renameFails(renamed([{ ...RENAME, column: 'gone_on' }]), 'column intents.gone_on does not exist');
});

test('rename fails when two entries name the same column', () => {
  renameFails(renamed([RENAME, { ...RENAME, published_as: 'other' }]), 'two entries name intents.answered_effective_to');
});

test('rename fails when an entry lacks reason, ledger or review_file', () => {
  for (const name of ['reason', 'ledger', 'review_file']) {
    const out = renamed([{ ...RENAME, [name]: ' ' }]);
    renameFails(out, `lacks ${name}`);
    assert.equal(isMapped(out), false);
  }
});

test('rename fails when the column is also mapped by its own name', () => {
  renameFails(renamed([RENAME], { ownName: true }), 'also mapped by its own name');
});

const BOTH = 'this.prisma.intents.findFirst() ?? this.prisma.versions.findFirst()';

test('rename fails on a named handler or DTO that does not carry the evidence', () => {
  renameFails(renamed([{ ...RENAME, handlers: ['AController.gone'] }]), 'AController.gone is not a single controller handler');
  renameFails(renamed([{ ...RENAME, dto: 'OtherDto' }]), 'AController.draft does not publish "effective_to" on OtherDto');
  // Another handler of the same controller reaching the model proves nothing for this one.
  renameFails(renamed([{ ...RENAME, handlers: ['AController.draft', 'AController.other'] }]), 'AController.other');
  for (const name of ['handlers', 'dto', 'also_published_by']) {
    const { [name]: _dropped, ...entry } = RENAME;
    renameFails(renamed([entry]), `lacks ${name}`);
  }
});

test('rename fails when it claims a property another column publishes and does not say so', () => {
  const out = renamed([{ ...RENAME, published_as: 'effective_from' }], { read: BOTH, dtoProps: ['effective_from'] });
  renameFails(out, 'also published by versions.effective_from, which the entry does not declare');
});

test('rename fails when two entries claim one property without declaring each other', () => {
  const out = renamed([RENAME, { ...RENAME, column: 'expires_on' }]);
  renameFails(out, 'also published by intents.expires_on, which');
  const declared = renamed([
    { ...RENAME, also_published_by: ['intents.expires_on'] },
    { ...RENAME, column: 'expires_on', also_published_by: ['intents.answered_effective_to'] },
  ]);
  assert.deepEqual(declared.failures.filter((f) => f.includes('rename')), []);
});

test('rename fails on a declared co-claimant that does not claim the property', () => {
  renameFails(renamed([{ ...RENAME, also_published_by: ['versions.effective_to'] }]), 'declares versions.effective_to, which does not publish');
});

test('rename fails on a declared co-claimant that is not counted as mapped', () => {
  const read = `${BOTH} ?? this.prisma.ledger.findFirst()`;
  const out = renamed([{ ...RENAME, also_published_by: ['versions.effective_to', 'ledger.effective_to'] }], { read });
  renameFails(out, 'declared co-claimant ledger.effective_to is not counted');
});

test('rename fails when published_as is a column of its own model', () => {
  const out = renamed([{ ...RENAME, published_as: 'expires_on' }], { dtoProps: ['expires_on'] });
  renameFails(out, 'expires_on is a column of its own model');
});

// The CLI's write paths, run as a process on a copy of the checker inside a
// throwaway repository whose only rename entry is refused.
const HERE = dirname(fileURLToPath(import.meta.url));
function repoWithBadRename() {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'wire-cli-')));
  const put = (path, text) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  for (const file of ['check-wire-contract-roundtrip.mjs', 'shrink-only-ratchet.mjs',
    'lib/wire-contract-inventory.mjs', 'lib/wire-contract-selftest.mjs']) {
    put(`scripts/${file}`, readFileSync(join(HERE, file), 'utf8'));
  }
  const typescript = dirname(createRequire(import.meta.url).resolve('typescript/package.json'));
  mkdirSync(join(root, 'node_modules'));
  symlinkSync(typescript, join(root, 'node_modules/typescript'), 'dir');
  put('backend/package.json', '{}');
  put('backend/node_modules/@prisma/client/index.js', `exports.Prisma = { dmmf: { datamodel: { models: [
    { name: 'invoices', dbName: null, fields: [{ name: 'due_on', kind: 'scalar', type: 'DateTime', isRequired: true, isList: false }] },
  ] } } };\n`);
  put('backend/prisma/schema.prisma', 'model invoices {\n  due_on DateTime @db.Date\n}\n');
  put('backend/src/.keep', '');
  put('backend/openapi.json', '{}');
  put('scripts/wire-contract-renames.json', JSON.stringify([{ ...RENAME, model: 'gone' }]));
  put('scripts/wire-contract-inventory.json', 'sealed inventory\n');
  put('scripts/wire-contract-baseline.json', `${JSON.stringify(reviewed({ inventoryFloor: 1, unmapped: ['invoices.due_on'] }))}\n`);
  return root;
}

for (const flag of ['--write', '--update']) {
  test(`${flag} refuses while a rename problem exists and seals nothing`, () => {
    const root = repoWithBadRename();
    const sealed = () => ['inventory', 'baseline']
      .map((name) => readFileSync(join(root, `scripts/wire-contract-${name}.json`), 'utf8'));
    const before = sealed();
    const run = spawnSync(process.execPath, [join(root, 'scripts/check-wire-contract-roundtrip.mjs'), flag], { encoding: 'utf8' });
    assert.equal(run.status, 1);
    assert.match(run.stderr, /^FAIL: rename entry gone\.answered_effective_to: model gone does not exist \(stale entry\)$/m);
    assert.deepEqual(sealed(), before);
  });
}

test('rename fails on an undeclared same-name column of any type', () => {
  for (const column of ['rule_ref', 'posted_at']) {
    const out = renamed([{ ...RENAME, published_as: column }], { read: BOTH, dtoProps: [column] });
    renameFails(out, `also published by versions.${column}, which the entry does not declare`);
  }
});

test('rename passes a declared column outside the inventory with its true type', () => {
  const entry = { ...RENAME, published_as: 'rule_ref', also_published_by: [{ column: 'versions.rule_ref', type: 'String' }] };
  const out = renamed([entry], { read: BOTH, dtoProps: ['rule_ref'] });
  assert.deepEqual(out.failures.filter((f) => f.includes('rename')), []);
});

test('rename fails on a co-claimant declared with a wrong type or in the wrong form', () => {
  const declare = (published, co) => renamed(
    [{ ...RENAME, published_as: published, also_published_by: [co] }], { read: BOTH, dtoProps: [published] });
  renameFails(declare('rule_ref', { column: 'versions.rule_ref', type: 'Int' }), 'versions.rule_ref is String, the entry records Int');
  renameFails(declare('rule_ref', 'versions.rule_ref'), 'versions.rule_ref is outside the inventory and must be declared with its type String');
  renameFails(declare('effective_to', { column: 'versions.effective_to', type: 'DateTime' }), 'versions.effective_to is a Decimal/@db.Date column and must be declared by name');
  renameFails(declare('rule_ref', { column: 'versions.gone', type: 'String' }), 'declares versions.gone, which does not publish');
  renameFails(declare('rule_ref', { column: 'versions.rule_ref' }), 'lacks also_published_by');
});
