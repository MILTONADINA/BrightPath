// Unit spec for scripts/lib/prisma-schema-drift.mjs (INV-DATA-001, gate [59]).
// No Docker: every case diffs two inline Prisma schemas. Each mutation must surface
// as FORWARD drift, because the allow-list and the replay gate depend on it.
import { mkdtempSync } from './test-temp-root.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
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

// ---- review P2: only a parsed top-level @db.Text / @db.JsonB may be folded. A default
// that merely contains that text is a value and must compare verbatim.
test('a native-type spelling inside a quoted default is not folded away', () => {
  const textDefault = mutate('note      String?', 'note      String? @default("@db.Text")');
  const empty = mutate('note      String?', 'note      String? @default("")');
  assert.ok(kinds(textDefault, empty).includes('column_mismatch public.kids.note'), 'a quoted @db.Text is a value');
  const jsonDefault = mutate('note      String?', 'note      Json? @default("@db.JsonB")');
  const jsonEmpty = mutate('note      String?', 'note      Json? @default("")');
  assert.ok(kinds(jsonDefault, jsonEmpty).includes('column_mismatch public.kids.note'));
  // two different quoted defaults that both contain a native-type spelling stay different
  assert.ok(kinds(textDefault, mutate('note      String?', 'note      String? @default("@db.JsonB")')).includes('column_mismatch public.kids.note'));
});

test('a quoted cast default is compared verbatim', () => {
  // The mangling case: folding @db.Text used to turn "'@db.Text'::text" into "''::text",
  // hiding the difference from an actual empty-string default.
  const withType = mutate('note      String?', 'note      String? @default(dbgenerated("\'@db.Text\'::text"))');
  const empty = mutate('note      String?', 'note      String? @default(dbgenerated("\'\'::text"))');
  assert.ok(kinds(withType, empty).includes('column_mismatch public.kids.note'));
  const otherCast = mutate('note      String?', 'note      String? @default(dbgenerated("\'x\'::text"))');
  const changedCast = mutate('note      String?', 'note      String? @default(dbgenerated("\'x\'::varchar"))');
  assert.ok(kinds(otherCast, changedCast).includes('column_mismatch public.kids.note'));
});

test('a real top-level @db.Text / @db.JsonB is still folded', () => {
  const text = mutate('name      String   @db.VarChar(50)', 'name      String @db.Text');
  assert.deepEqual(kinds(text, mutate('name      String   @db.VarChar(50)', 'name      String')), []);
  const json = mutate('note      String?', 'note      Json? @db.JsonB');
  assert.deepEqual(kinds(json, mutate('note      String?', 'note      Json?')), []);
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

// ---- real drift stays reported after the default-native-type / @updatedAt folding
test('a real type change (Int vs String) and a missing column are still reported', () => {
  assert.ok(kinds(BASE, mutate('name      String   @db.VarChar(50)', 'name      Int')).includes('column_mismatch public.kids.name'));
  assert.ok(kinds(BASE, mutate('  name      String   @db.VarChar(50)\n', '')).includes('missing_column public.kids.name'));
  assert.ok(kinds(BASE, mutate('note      String?', 'note      Int?')).includes('column_mismatch public.kids.note'));
});

// ---- field-level @map: the database column name is the fact, not the Prisma field name
test('a @map-renamed field keys its column and its index by the database column', () => {
  const declared = BASE.replace('  name      String   @db.VarChar(50)\n', '  label     String   @db.VarChar(50) @map("name")\n').replace(
    '  @@index([tenant_id], map: "idx_kids_tenant")\n',
    '  @@index([tenant_id], map: "idx_kids_tenant")\n  @@index([label], map: "idx_kids_label")\n',
  );
  const rebuilt = BASE.replace(
    '  @@index([tenant_id], map: "idx_kids_tenant")\n',
    '  @@index([tenant_id], map: "idx_kids_tenant")\n  @@index([name], map: "idx_kids_label")\n',
  );
  assert.deepEqual(kinds(declared, rebuilt), [], 'an unmapped rename is not drift');
  const movedIndex = rebuilt.replace('@@index([name], map: "idx_kids_label")', '@@index([status], map: "idx_kids_label")');
  assert.ok(kinds(declared, movedIndex).some((k) => k.startsWith('missing_index')), 'an index on another column still drifts');
  // the same @map pointing at a column the rebuilt side does not have is still drift
  const otherDbColumn = BASE.replace('  name      String   @db.VarChar(50)\n', '  surname   String   @db.VarChar(50)\n');
  assert.ok(kinds(declared, otherDbColumn).some((k) => k.startsWith('missing_column')), 'a different mapped column still drifts');
});

// ---- FK scoped form: the rebuilt constraint states the declared column pair(s) plus scope columns
const SCOPED = (rel) => `
model tenants {
  id   String @id @db.Uuid
  kids kids[]
}

model kids {
  id        String  @id @db.Uuid
  tenant_id String  @db.Uuid
  ref       String  @db.Uuid
  score     Int

  tenants tenants @relation(${rel})
}
`;
const scopedKinds = (declaredRel, rebuiltRel) => diff(SCOPED(declaredRel), SCOPED(rebuiltRel)).forward.map((d) => `${d.kind} ${d.object}`);

test('a rebuilt FK that adds scope columns to the declared pairs is the same relation', () => {
  const declared = 'fields: [ref], references: [id], onDelete: Cascade';
  const rebuilt = 'fields: [ref, tenant_id], references: [id, tenant_id], onDelete: Cascade';
  assert.deepEqual(scopedKinds(declared, rebuilt), []);
  assert.deepEqual(diff(SCOPED(declared), SCOPED(rebuilt)).reverse, [], 'the wider rebuilt FK is not an extra FK');
});

// ---- review P1: a wider rebuilt FK only enforces the narrower declared FK when every
// extra child column is NOT NULL. PostgreSQL MATCH SIMPLE skips the check for a row with
// any NULL FK column, so a nullable scope column lets an orphan through.
const SCOPED_FK = (rel, cols) => `
model tenants {
  id        String @id @db.Uuid
  tenant_id String @db.Uuid
  kids      kids[]
}

model kids {
  id String @id @db.Uuid
  ref String @db.Uuid
${cols}

  tenants tenants? @relation(${rel})
}
`;
const FK_DECLARED = 'fields: [ref], references: [id], onDelete: Cascade';
const FK_REBUILT = 'fields: [ref, tenant_id], references: [id, tenant_id], onDelete: Cascade';
const TENANT_NOT_NULL = '  tenant_id String @db.Uuid\n';
const TENANT_NULLABLE = '  tenant_id String? @db.Uuid\n';
const scopedKindsWith = (cols, rebuilt = FK_REBUILT) => diff(SCOPED_FK(FK_DECLARED, cols), SCOPED_FK(rebuilt, cols)).forward.map((d) => `${d.kind} ${d.object}`);

test('a rebuilt composite FK with a NULLABLE extra child column does not enforce the declared FK', () => {
  assert.deepEqual(scopedKindsWith(TENANT_NULLABLE), ['missing_fk public.kids(ref)->public.tenants(id)']);
});

test('a rebuilt composite FK is folded only when every extra child column is NOT NULL', () => {
  assert.deepEqual(scopedKindsWith(TENANT_NOT_NULL), []);
  // one extra column at a time: an extra NOT NULL pair keeps the fold, a nullable pair does not
  const twoExtras = '  tenant_id String @db.Uuid\n  score Int?\n';
  const mixed = 'fields: [ref, tenant_id, score], references: [id, tenant_id, score], onDelete: Cascade';
  assert.deepEqual(scopedKindsWith(twoExtras, mixed), ['missing_fk public.kids(ref)->public.tenants(id)']);
  assert.deepEqual(scopedKindsWith('  tenant_id String @db.Uuid\n  score Int\n', mixed), []);
});

test('a scoped FK still drifts on a different target, a narrower rebuilt side or another action', () => {
  const declared = 'fields: [ref], references: [id], onDelete: Cascade';
  const otherTarget = 'fields: [ref, tenant_id], references: [id, tenant_id], onDelete: Cascade';
  // declared points elsewhere: no pair matches, so the FK is missing
  assert.ok(scopedKinds('fields: [ref], references: [tenant_id], onDelete: Cascade', otherTarget).some((k) => k.startsWith('missing_fk')));
  // the declared side names MORE columns than the rebuilt side: drift
  assert.ok(
    scopedKinds('fields: [ref, tenant_id], references: [id, tenant_id], onDelete: Cascade', declared).some((k) => k.startsWith('missing_fk')),
  );
  // same pairs, different action: drift
  assert.ok(scopedKinds(declared, 'fields: [ref, tenant_id], references: [id, tenant_id], onDelete: SetNull').some((k) => k.startsWith('fk_mismatch')));
  // same cardinality and pairs: never folded away
  assert.deepEqual(scopedKinds(declared, declared), []);
});

// ---- review thread on :271: a rebuilt FK widened to [class_section_id, tenant_id] that
// keeps SET NULL nulls EVERY referencing column, so PostgreSQL rejects a parent delete that
// the declared single-column FK permits. Matching action names do not make it the same
// relation. This is the reviewer's exact calendar_events counterexample.
const CALENDAR = (rel) => `
model classes {
  id              String            @id @db.Uuid
  tenant_id       String            @db.Uuid
  calendar_events calendar_events[]

  @@unique([id, tenant_id], map: "classes_id_tenant_key")
}

model calendar_events {
  id               String   @id @db.Uuid
  tenant_id        String   @db.Uuid
  class_section_id String?  @db.Uuid
  start_date       DateTime @db.Date
  classes          classes? @relation(${rel})
}
`;
const CAL_DECLARED = 'fields: [class_section_id], references: [id], onDelete: SetNull, onUpdate: NoAction';
const CAL_WIDENED = 'fields: [class_section_id, tenant_id], references: [id, tenant_id], onDelete: SetNull, onUpdate: NoAction';
const CAL_MISSING = 'missing_fk public.calendar_events(class_section_id)->public.classes(id)';
const CAL_WIDENED_ID = 'public.calendar_events(class_section_id,tenant_id)->public.classes(id,tenant_id)';
const calKinds = (declared, rebuilt, opts) => diff(CALENDAR(declared), CALENDAR(rebuilt), opts).forward.map((d) => `${d.kind} ${d.object}`);

test('the calendar_events SET NULL widening is drift, not a scoped fold', () => {
  assert.deepEqual(calKinds(CAL_DECLARED, CAL_WIDENED), [CAL_MISSING]);
  // and the widened constraint is not quietly consumed as if it were the declared relation
  assert.deepEqual(diff(CALENDAR(CAL_DECLARED), CALENDAR(CAL_WIDENED)).reverse.map((d) => d.object), [CAL_WIDENED_ID]);
});

test('a column-list SET NULL composite still folds into the narrower declared FK', () => {
  // `ON DELETE SET NULL (class_section_id)` names exactly the declared (nullable) column.
  const confined = new Map([[CAL_WIDENED_ID, [['class_section_id']]]]);
  assert.deepEqual(calKinds(CAL_DECLARED, CAL_WIDENED, { setNullColumns: confined }), []);
  assert.deepEqual(diff(CALENDAR(CAL_DECLARED), CALENDAR(CAL_WIDENED), { setNullColumns: confined }).reverse, []);
});

test('a nulling fold is refused when the evidence names any other column set', () => {
  // names the NOT NULL scope column: PostgreSQL would null it, so the fold is not the FK
  assert.deepEqual(calKinds(CAL_DECLARED, CAL_WIDENED, { setNullColumns: new Map([[CAL_WIDENED_ID, [['tenant_id']]]]) }), [CAL_MISSING]);
  // names the declared column AND the scope column
  assert.deepEqual(calKinds(CAL_DECLARED, CAL_WIDENED, { setNullColumns: new Map([[CAL_WIDENED_ID, [['class_section_id', 'tenant_id']]]]) }), [CAL_MISSING]);
  // evidence for a different constraint states nothing about this one
  assert.deepEqual(calKinds(CAL_DECLARED, CAL_WIDENED, { setNullColumns: new Map([['public.other(a)->public.parent(id)', [['class_section_id']]]]) }), [CAL_MISSING]);
});

test('an ON UPDATE nulling widening never folds: PostgreSQL has no ON UPDATE column list', () => {
  // "a column list with SET DEFAULT is only supported for ON DELETE actions"
  const declared = 'fields: [class_section_id], references: [id], onDelete: NoAction, onUpdate: SetNull';
  const widened = 'fields: [class_section_id, tenant_id], references: [id, tenant_id], onDelete: NoAction, onUpdate: SetNull';
  const confined = new Map([[CAL_WIDENED_ID, [['class_section_id']]]]);
  assert.deepEqual(calKinds(declared, widened), [CAL_MISSING]);
  assert.deepEqual(calKinds(declared, widened, { setNullColumns: confined }), [CAL_MISSING]);
});

test('a SET DEFAULT widening follows the SET NULL rule', () => {
  const declared = 'fields: [class_section_id], references: [id], onDelete: SetDefault, onUpdate: NoAction';
  const widened = 'fields: [class_section_id, tenant_id], references: [id, tenant_id], onDelete: SetDefault, onUpdate: NoAction';
  assert.deepEqual(calKinds(declared, widened), [CAL_MISSING]);
  assert.deepEqual(calKinds(declared, widened, { setNullColumns: new Map([[CAL_WIDENED_ID, [['class_section_id']]]]) }), []);
});

test('a cascade widening is still the scope-predicate fold, with no evidence at all', () => {
  // the fold exists for scope FKs whose action writes nothing into the child row
  const declared = 'fields: [class_section_id], references: [id], onDelete: Cascade, onUpdate: NoAction';
  const widened = 'fields: [class_section_id, tenant_id], references: [id, tenant_id], onDelete: Cascade, onUpdate: NoAction';
  assert.deepEqual(calKinds(declared, widened), []);
});

test('CLI: --set-null-columns admits the column-list SET NULL fold and nothing wider', () => {
  const dir = mkdtempSync(join(tmpdir(), 'drift-nulls-'));
  const exp = join(dir, 'e.prisma');
  const act = join(dir, 'a.prisma');
  const evidence = join(dir, 'nulls.tsv');
  writeFileSync(exp, CALENDAR(CAL_DECLARED));
  writeFileSync(act, CALENDAR(CAL_WIDENED));
  const script = join(dirname(fileURLToPath(import.meta.url)), 'lib', 'prisma-schema-drift.mjs');
  const run = () => spawnSync('node', [script, exp, act, '--set-null-columns', evidence], { encoding: 'utf8' });

  writeFileSync(evidence, '');
  const bare = run();
  assert.equal(bare.status, 1, 'without evidence the widening must fail the gate');
  assert.match(bare.stdout, /FORWARD missing_fk public\.calendar_events\(class_section_id\)->public\.classes\(id\)$/m);

  writeFileSync(evidence, `${CAL_WIDENED_ID}\tclass_section_id\n`);
  assert.equal(run().status, 0, run().stdout);

  writeFileSync(evidence, `${CAL_WIDENED_ID}\tclass_section_id,tenant_id\n`);
  assert.equal(run().status, 1, 'naming the scope column must still fail');
});

// ---- catalog FK actions: `prisma db pull` cannot carry ON DELETE RESTRICT on a nullable
// relation (it prints no onDelete, whose optional-relation default is SetNull), so the
// rebuilt side's actions come from pg_constraint and the declared side from schema.prisma.
const NULLABLE_FK = 'public.kids(parent_id)->public.parents(id)';
const CATALOG = (del) => new Map([[NULLABLE_FK, [`del=${del} upd=NoAction`]]]);
const catKinds = (declaredRel, rebuiltRel, catalog) => diff(CAT_SCHEMA(declaredRel), CAT_SCHEMA(rebuiltRel), { fkActions: catalog }).forward.map((d) => `${d.kind} ${d.object}`);
const CAT_SCHEMA = (rel) => `
model parents {
  id   String @id @db.Uuid
  kids kids[]
}

model kids {
  id        String   @id @db.Uuid
  parent_id String?  @db.Uuid
  parents   parents? @relation(fields: [parent_id], references: [id], ${rel})
}
`;

test('a catalog RESTRICT under a declared SetNull nullable FK is drift the projection cannot see', () => {
  const declaredSetNull = 'onDelete: SetNull, onUpdate: NoAction';
  // db pull prints the same SetNull it printed for the wrong schema, so without the catalog
  // the RESTRICT is invisible:
  assert.deepEqual(diff(CAT_SCHEMA(declaredSetNull), CAT_SCHEMA(declaredSetNull)).forward, []);
  // with the catalog, the declared SetNull is compared with the constraint's RESTRICT:
  assert.deepEqual(catKinds(declaredSetNull, declaredSetNull, CATALOG('Restrict')), [`fk_mismatch ${NULLABLE_FK}`]);
  // the fix (an explicit Restrict) matches the catalog:
  assert.deepEqual(catKinds('onDelete: Restrict, onUpdate: NoAction', declaredSetNull, CATALOG('Restrict')), []);
});

test('the declared side defaulted action is compared too: optional -> SetNull, required -> Restrict', () => {
  // optional relation with no onDelete declares SetNull; the database says RESTRICT.
  assert.deepEqual(catKinds('onUpdate: NoAction', 'onUpdate: NoAction', CATALOG('Restrict')), [`fk_mismatch ${NULLABLE_FK}`]);
  assert.deepEqual(catKinds('onDelete: SetNull, onUpdate: NoAction', 'onUpdate: NoAction', CATALOG('SetNull')), []);
  // required relation with no onDelete declares Restrict.
  const required = 'onUpdate: NoAction';
  const requiredSchema = (rel) => CAT_SCHEMA(rel).replace('parent_id String?', 'parent_id String').replace('parents?', 'parents');
  const requiredKinds = (declaredRel, del) =>
    diff(requiredSchema(declaredRel), requiredSchema(declaredRel), { fkActions: CATALOG(del) }).forward.map((d) => `${d.kind} ${d.object}`);
  assert.deepEqual(requiredKinds(required, 'Restrict'), []);
  assert.deepEqual(requiredKinds(required, 'SetNull'), [`fk_mismatch ${NULLABLE_FK}`]);
  // NoAction and Restrict are different catalog actions: a required relation defaulting to
  // Restrict is drift against a NO ACTION constraint.
  assert.deepEqual(requiredKinds(required, 'NoAction'), [`fk_mismatch ${NULLABLE_FK}`]);
});

test('onUpdate is compared against the catalog, with Cascade as the declared default', () => {
  assert.deepEqual(catKinds('onDelete: Cascade', 'onDelete: Cascade', new Map([[NULLABLE_FK, ['del=Cascade upd=Cascade']]])), []);
  assert.deepEqual(catKinds('onDelete: Cascade', 'onDelete: Cascade', new Map([[NULLABLE_FK, ['del=Cascade upd=NoAction']]])), [`fk_mismatch ${NULLABLE_FK}`]);
  assert.deepEqual(
    catKinds('onDelete: Cascade, onUpdate: NoAction', 'onDelete: Cascade', new Map([[NULLABLE_FK, ['del=Cascade upd=NoAction']]])),
    [],
  );
});

test('a rebuilt FK with no catalog action line is unverified drift, never a projection guess', () => {
  const d = diff(CAT_SCHEMA('onDelete: SetNull, onUpdate: NoAction'), CAT_SCHEMA('onDelete: SetNull, onUpdate: NoAction'), { fkActions: new Map() });
  assert.deepEqual(d.forward.map((x) => `${x.kind} ${x.object}`), [`fk_mismatch ${NULLABLE_FK}`]);
  assert.equal(d.forward[0].actual, 'unverified');
});

test('CLI: --fk-actions drives the rebuilt side; an empty file fails closed', () => {
  const dir = mkdtempSync(join(tmpdir(), 'drift-fkact-'));
  const exp = join(dir, 'e.prisma');
  const act = join(dir, 'a.prisma');
  const actions = join(dir, 'fk-actions.tsv');
  writeFileSync(exp, CAT_SCHEMA('onDelete: SetNull, onUpdate: NoAction'));
  writeFileSync(act, CAT_SCHEMA('onDelete: SetNull, onUpdate: NoAction'));
  const script = join(dirname(fileURLToPath(import.meta.url)), 'lib', 'prisma-schema-drift.mjs');
  const run = () => spawnSync('node', [script, exp, act, '--fk-actions', actions], { encoding: 'utf8' });

  writeFileSync(actions, `${NULLABLE_FK}\tr\ta\n`);
  const drift = run();
  assert.equal(drift.status, 1, 'the planted RESTRICT must fail the gate');
  assert.match(drift.stdout, /FORWARD fk_mismatch public\.kids\(parent_id\)->public\.parents\(id\).*expected=\[del=SetNull upd=NoAction\] actual=\[del=Restrict upd=NoAction\]/m);

  writeFileSync(actions, `${NULLABLE_FK}\tn\ta\n`);
  assert.equal(run().status, 0, run().stdout);

  writeFileSync(actions, '');
  const bare = run();
  assert.equal(bare.status, 1, 'without catalog actions the rebuilt FK is unverified');
  assert.match(bare.stdout, /actual=\[unverified\]/);
});

// ---- a widened (scoped) rebuilt FK with a different catalogue action: the action difference
// is the drift. `prisma db pull` prints no onDelete for a composite FK holding a nullable
// column, so the projection can only read SetNull there; the catalog reads RESTRICT.
const WIDE_SCOPED = (rel) => `
model parents {
  id        String @id @db.Uuid
  tenant_id String @db.Uuid
  kids      kids[]

  @@unique([id, tenant_id])
}

model kids {
  id        String   @id @db.Uuid
  tenant_id String   @db.Uuid
  parent_id String?  @db.Uuid
  parents   parents? @relation(${rel})
}
`;
const DECLARED_ONE = 'fields: [parent_id], references: [id]';
const WIDENED_ONE = 'fields: [parent_id, tenant_id], references: [id, tenant_id]';
const WIDE_ID = 'public.kids(parent_id,tenant_id)->public.parents(id,tenant_id)';

test('a widened scoped FK with a RESTRICT catalog action is fk_mismatch, not a folded SetNull', () => {
  const widenedSchema = WIDE_SCOPED(WIDENED_ONE);
  // the declared side is a single optional FK whose default is SetNull
  const declaredSchema = WIDE_SCOPED(DECLARED_ONE);
  const catalog = new Map([[WIDE_ID, ['del=Restrict upd=NoAction']]]);
  const withCatalog = diff(declaredSchema, widenedSchema, { fkActions: catalog }).forward;
  assert.deepEqual(
    withCatalog.map((d) => `${d.kind} ${d.object}`),
    ['fk_mismatch public.kids(parent_id)->public.parents(id)'],
  );
  assert.equal(withCatalog[0].expected, 'del=SetNull upd=Cascade');
  assert.equal(withCatalog[0].actual, 'del=Restrict upd=NoAction');
  // The projection cannot say RESTRICT here: it reads SetNull on both sides, so without the
  // catalog the same widening is only a missing FK -- and the widened FK is left as extra.
  const projected = diff(declaredSchema, widenedSchema);
  assert.deepEqual(projected.forward.map((d) => `${d.kind} ${d.object}`), ['missing_fk public.kids(parent_id)->public.parents(id)']);
  assert.deepEqual(projected.reverse.map((d) => d.object), [WIDE_ID]);
  // A catalogue that agrees with the declaration keeps the scope-predicate fold (the nulling
  // still needs the column-list evidence: ON DELETE SET NULL on a wider constraint is not
  // the declared FK).
  const agree = new Map([[WIDE_ID, ['del=SetNull upd=Cascade']]]);
  assert.deepEqual(diff(declaredSchema, widenedSchema, { fkActions: agree }).forward.map((d) => d.kind), ['missing_fk']);
  const confined = new Map([[WIDE_ID, [['parent_id']]]]);
  assert.deepEqual(diff(declaredSchema, widenedSchema, { fkActions: agree, setNullColumns: confined }).forward, []);
});
