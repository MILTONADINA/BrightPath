// Unit spec for scripts/lib/prisma-schema-drift.mjs (INV-DATA-001, gate [29]).
// No Docker: every case diffs two inline Prisma schemas. Each mutation must surface
// as FORWARD drift, because the allow-list and the replay gate depend on it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { diff } from './lib/prisma-schema-drift.mjs';

const BASE = `
enum Status {
  open
  closed
}

model tenants {
  id String @id @db.Uuid
  kids kids[]
}

model kids {
  id        String   @id @db.Uuid
  tenant_id String   @db.Uuid
  name      String   @db.VarChar(50)
  note      String?
  status    Status   @default(open)
  tenants   tenants  @relation(fields: [tenant_id], references: [id], onDelete: Cascade)

  @@index([tenant_id], map: "idx_kids_tenant")
}
`;

const kinds = (expected, actual) =>
  diff(expected, actual).forward.map((d) => `${d.kind} ${d.object}`);
const mutate = (from, to) => {
  assert.ok(BASE.includes(from), `fixture lacks: ${from}`);
  return BASE.replace(from, to);
};

test('identical schemas have no drift', () => {
  const d = diff(BASE, BASE);
  assert.deepEqual(d.forward, []);
  assert.deepEqual(d.reverse, []);
});

test('a removed model is forward drift', () => {
  const actual = BASE.replace(/model kids \{[\s\S]*?\n\}\n/, '').replace('  kids kids[]\n', '');
  assert.ok(kinds(BASE, actual).includes('missing_table public.kids'));
});

test('a removed column is forward drift', () => {
  assert.ok(kinds(BASE, mutate('  name      String   @db.VarChar(50)\n', '')).includes('missing_column public.kids.name'));
});

test('a changed column type or length is forward drift', () => {
  assert.ok(kinds(BASE, mutate('@db.VarChar(50)', '@db.VarChar(255)')).includes('column_mismatch public.kids.name'));
});

test('a nullability change is forward drift', () => {
  assert.ok(kinds(BASE, mutate('note      String?', 'note      String')).includes('column_mismatch public.kids.note'));
});

test('a removed index is forward drift', () => {
  const found = kinds(BASE, mutate('  @@index([tenant_id], map: "idx_kids_tenant")\n', ''));
  assert.ok(found.some((k) => k.startsWith('missing_index public.kids @@index')), found.join('\n'));
});

test('an index access method change (Gin vs btree) is forward drift', () => {
  const idx = '  @@index([tenant_id], map: "idx_kids_tenant")\n';
  const gin = mutate(idx, '  @@index([tenant_id], map: "idx_kids_tenant", type: Gin)\n');
  const toBtree = kinds(gin, BASE);
  assert.ok(toBtree.some((k) => k.startsWith('missing_index public.kids @@index')), toBtree.join('\n'));
  assert.deepEqual(diff(gin, gin).forward, []);
  assert.deepEqual(diff(BASE, mutate(idx, '  @@index([tenant_id], map: "idx_kids_tenant", type: BTree)\n')).forward, []);
});

test('a removed enum value is forward drift', () => {
  assert.ok(kinds(BASE, mutate('  open\n  closed\n', '  open\n')).includes('enum_mismatch Status'));
});

test('a changed FK action is forward drift', () => {
  const found = kinds(BASE, mutate('onDelete: Cascade', 'onDelete: SetNull'));
  assert.ok(found.some((k) => k.startsWith('fk_mismatch public.kids(tenant_id)')), found.join('\n'));
});

test('an extra object only on the rebuilt side is reverse, not forward', () => {
  const d = diff(mutate('  note      String?\n', ''), BASE);
  assert.deepEqual(d.forward, []);
  assert.ok(d.reverse.some((r) => r.object === 'public.kids.note'));
});

test('a field-level @ignore appearing on the rebuilt side is forward drift', () => {
  assert.ok(kinds(BASE, mutate('note      String?', 'note      String? @ignore')).includes('column_mismatch public.kids.note'));
});

test('a field-level @ignore disappearing from the rebuilt side is forward drift', () => {
  const ignored = mutate('note      String?', 'note      String? @ignore');
  assert.ok(kinds(ignored, BASE).includes('column_mismatch public.kids.note'));
});

test('a model-level @@ignore appearing on the rebuilt side is forward drift', () => {
  const actual = mutate('  @@index([tenant_id], map: "idx_kids_tenant")\n', '  @@index([tenant_id], map: "idx_kids_tenant")\n  @@ignore\n');
  assert.ok(kinds(BASE, actual).includes('ignore_mismatch public.kids'));
});

test('a model-level @@ignore disappearing from the rebuilt side is forward drift', () => {
  const expected = mutate('  @@index([tenant_id], map: "idx_kids_tenant")\n', '  @@index([tenant_id], map: "idx_kids_tenant")\n  @@ignore\n');
  assert.ok(kinds(expected, BASE).includes('ignore_mismatch public.kids'));
});

test('CLI: allow-list entries suppress drift, stale entries and unlisted drift fail', () => {
  const dir = mkdtempSync(join(tmpdir(), 'drift-spec-'));
  const exp = join(dir, 'e.prisma');
  const act = join(dir, 'a.prisma');
  const allow = join(dir, 'allow.txt');
  writeFileSync(exp, BASE);
  writeFileSync(act, mutate('note      String?', 'note      String'));
  const script = join(dirname(fileURLToPath(import.meta.url)), 'lib', 'prisma-schema-drift.mjs');
  const run = () => spawnSync('node', [script, exp, act, '--allow', allow], { encoding: 'utf8' });

  writeFileSync(allow, '');
  assert.equal(run().status, 1, 'unlisted drift must fail');

  writeFileSync(allow, 'column_mismatch public.kids.note expected=[String?] actual=[String]\n');
  assert.equal(run().status, 0, 'listed drift must pass');

  writeFileSync(allow, 'column_mismatch public.kids.note expected=[String?] actual=[String]\ncolumn_mismatch public.kids.name\n');
  const stale = run();
  assert.equal(stale.status, 1, 'a stale allow entry must fail');
  assert.match(stale.stdout, /STALE-ALLOW column_mismatch public\.kids\.name/);
});

test('CLI: a pinned allow entry hides only the pinned values, not a later different change', () => {
  const dir = mkdtempSync(join(tmpdir(), 'drift-spec-'));
  const exp = join(dir, 'e.prisma');
  const act = join(dir, 'a.prisma');
  const allow = join(dir, 'allow.txt');
  writeFileSync(exp, BASE);
  writeFileSync(act, mutate('note      String?', 'note      String'));
  const script = join(dirname(fileURLToPath(import.meta.url)), 'lib', 'prisma-schema-drift.mjs');
  const run = () => spawnSync('node', [script, exp, act, '--allow', allow], { encoding: 'utf8' });

  writeFileSync(allow, 'column_mismatch public.kids.note expected=[String?] actual=[String]\n');
  assert.equal(run().status, 0, 'the pinned drift must pass');

  // The column later changes again (type): same kind+object, different values.
  writeFileSync(act, mutate('note      String?', 'note      Int'));
  const changed = run();
  assert.equal(changed.status, 1, 'a different change to an allowed column must fail');
  assert.match(changed.stdout, /FORWARD column_mismatch public\.kids\.note/);

  // A bare entry would hide any later change, so it is blocking and names the pin to use.
  writeFileSync(act, mutate('note      String?', 'note      String'));
  writeFileSync(allow, 'column_mismatch public.kids.note\n');
  const bare = run();
  assert.equal(bare.status, 1, 'an unpinned mismatch entry must fail the gate');
  assert.match(bare.stdout, /UNPINNED-ALLOW column_mismatch public\.kids\.note/);
  assert.match(bare.stdout, /FORWARD column_mismatch public\.kids\.note.*expected=\[String\?\] actual=\[String\]$/m);
});

test('a // inside a quoted default does not truncate the line', () => {
  const a = mutate('note      String?', 'note      String? @default("http://a.example/x")');
  const b = mutate('note      String?', 'note      String? @default("http://a.example/y")');
  assert.ok(kinds(a, b).includes('column_mismatch public.kids.note'));
  const commented = mutate('note      String?', 'note      String? // why');
  assert.deepEqual(kinds(commented, BASE), []);
});

test('a Prisma view block is diffed like a model (dropping it is missing_table)', () => {
  const withView = `${BASE}\nview kid_names {\n  id String @unique @db.Uuid\n}\n`;
  assert.ok(kinds(withView, BASE).includes('missing_table public.kid_names'));
});

test('a rebuilt-side table with no model fails unless listed in --reverse-allow (ratchet)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'drift-rev-'));
  const script = join(dirname(fileURLToPath(import.meta.url)), 'lib', 'prisma-schema-drift.mjs');
  const exp = join(dir, 'e.prisma');
  const act = join(dir, 'a.prisma');
  const allow = join(dir, 'r.txt');
  writeFileSync(exp, BASE);
  writeFileSync(act, `${BASE}\nmodel orphans {\n  id String @id @db.Uuid\n}\n`);
  const run = () => spawnSync('node', [script, exp, act, '--reverse-allow', allow], { encoding: 'utf8' });
  writeFileSync(allow, '');
  const bad = run();
  assert.equal(bad.status, 1, bad.stdout);
  assert.match(bad.stdout, /REVERSE extra_table public\.orphans {2}\(NEW: table has no Prisma model\)/);
  writeFileSync(allow, 'extra_table public.orphans\n');
  assert.equal(run().status, 0, run().stdout);
  writeFileSync(act, BASE);
  const stale = run();
  assert.equal(stale.status, 1, stale.stdout);
  assert.match(stale.stdout, /STALE-REVERSE extra_table public\.orphans/);
});
