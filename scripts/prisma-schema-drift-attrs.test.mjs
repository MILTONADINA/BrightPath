// One case per Prisma attribute the drift diff compares (INV-DATA-001, gate [59]; class-sweep directive recorded in ADR-008).
// The attribute list is enumerated in docs/architecture/ADR/ADR-008-MIGRATION-REPLAY-PARITY.md
// ("Attribute coverage"). Each case: expected carries the attribute, actual differs -> FORWARD.
import test from 'node:test';
import assert from 'node:assert/strict';
import { diff } from './lib/prisma-schema-drift.mjs';

const schema = ({ enumBody = '  A\n  B\n', enumAttrs = '', model = '', fields = '', idx = '  @@index([x])\n', rel = 'onDelete: Cascade' } = {}) => `
enum E {
${enumBody}${enumAttrs}}

model p {
  id String @id @db.Uuid
  k  k[]
}

model k {
  id String @id @db.Uuid
  pid String @db.Uuid
  x  String
  y  String
${fields}  p  p @relation(fields: [pid], references: [id], ${rel})

${idx}${model}}
`;
const fwd = (a, b) => diff(a, b).forward.map((d) => `${d.kind} ${d.object}`);
const drifts = (a, b) => assert.ok(fwd(a, b).length > 0, 'expected FORWARD drift, got none');
const same = (a, b) => assert.deepEqual(fwd(a, b), []);
const withIdx = (i) => schema({ idx: `  ${i}\n` });

test('baseline: identical schemas do not drift', () => same(schema(), schema()));

// ---- index / unique / primary key: fields, order, sort, length, ops, type, where, clustered
test('index sort order (Desc vs Asc) is drift', () => drifts(withIdx('@@index([x(sort: Desc)])'), withIdx('@@index([x])')));
test('index sort order: explicit Asc equals the default', () => same(withIdx('@@index([x(sort: Asc)])'), withIdx('@@index([x])')));
test('index length is drift', () => drifts(withIdx('@@index([x(length: 10)])'), withIdx('@@index([x])')));
test('index opclass is drift', () => drifts(withIdx('@@index([x(ops: raw("gin_trgm_ops"))], type: Gin)'), withIdx('@@index([x], type: Gin)')));
test('index opclass value change is drift', () =>
  drifts(withIdx('@@index([x(ops: raw("gin_trgm_ops"))], type: Gin)'), withIdx('@@index([x(ops: raw("gist_trgm_ops"))], type: Gin)')));
test('index access method is drift', () => drifts(withIdx('@@index([x], type: Gin)'), withIdx('@@index([x])')));
test('partial index (where) is drift', () => drifts(withIdx('@@index([x], where: "y > 0")'), withIdx('@@index([x])')));
test('partial index predicate change is drift', () => drifts(withIdx('@@index([x], where: "y > 0")'), withIdx('@@index([x], where: "y > 1")')));
test('index column set is drift', () => drifts(withIdx('@@index([x, y])'), withIdx('@@index([x])')));
test('index column order is drift', () => drifts(withIdx('@@index([x, y])'), withIdx('@@index([y, x])')));
test('index vs unique is drift', () => drifts(withIdx('@@unique([x])'), withIdx('@@index([x])')));
test('composite primary key columns are drift', () => drifts(withIdx('@@id([x, y])'), withIdx('@@id([x])')));
test('clustered index is drift', () => drifts(withIdx('@@index([x], clustered: true)'), withIdx('@@index([x])')));
test('field-level @unique is drift when missing', () => drifts(schema({ idx: '', fields: '  z String @unique\n' }), schema({ idx: '', fields: '  z String\n' })));
test('field-level @unique(sort: Desc) is drift', () =>
  drifts(schema({ idx: '', fields: '  z String @unique(sort: Desc)\n' }), schema({ idx: '', fields: '  z String @unique\n' })));
test('field-level @id(length:) is drift', () =>
  drifts(schema({ idx: '', fields: '  z String @id(length: 5)\n' }), schema({ idx: '', fields: '  z String @id\n' })));
test('an unknown model-level attribute is kept, not dropped', () =>
  drifts(schema({ model: '  @@fancy([x], flavour: "a")\n' }), schema()));

// ---- multiplicity: identical definitions under different names are separate indexes
test('a duplicate index (same definition, other name) missing from actual is drift', () =>
  drifts(schema({ idx: '  @@index([x], map: "a")\n  @@index([x], map: "b")\n' }), schema({ idx: '  @@index([x], map: "a")\n' })));
test('duplicate unique constraints: a missing copy is drift', () =>
  drifts(schema({ idx: '  @@unique([x], map: "a")\n  @@unique([x], map: "b")\n' }), schema({ idx: '  @@unique([x], map: "a")\n' })));
test('field-level @unique plus @@unique on one column: a missing copy is drift', () =>
  drifts(schema({ idx: '  @@unique([z])\n', fields: '  z String @unique\n' }), schema({ idx: '', fields: '  z String @unique\n' })));
test('the same duplicated indexes on both sides do not drift', () =>
  same(schema({ idx: '  @@index([x], map: "a")\n  @@index([x], map: "b")\n' }), schema({ idx: '  @@index([x], map: "c")\n  @@index([x], map: "d")\n' })));

// ---- false failures: equal indexes spelled differently must not drift
test('named fields: argument equals positional list', () => same(withIdx('@@index(fields: [x])'), withIdx('@@index([x])')));
test('nested-paren opclass is parsed (same index, same result)', () =>
  same(withIdx('@@index([x(ops: raw("gin_trgm_ops"))], type: Gin)'), withIdx('@@index([x(ops: raw("gin_trgm_ops"))], type: Gin)')));
test('index names (map:/name:) are deliberately not compared', () =>
  same(withIdx('@@index([x], map: "a_idx")'), withIdx('@@index([x], map: "b_idx")')));
test('type: BTree equals the omitted default', () => same(withIdx('@@index([x], type: BTree)'), withIdx('@@index([x])')));

// ---- enums: values, @map per value, @@map, @@schema
test('enum value removed is drift', () => drifts(schema(), schema({ enumBody: '  A\n' })));
test('enum value @map change is drift', () =>
  drifts(schema({ enumBody: '  A @map("a")\n  B\n' }), schema({ enumBody: '  A @map("b")\n  B\n' })));
test('enum value @map removed is drift', () => drifts(schema({ enumBody: '  A @map("a")\n  B\n' }), schema()));
test('enum @@map (DB type name) is drift', () =>
  drifts(schema({ enumAttrs: '  @@map("e1")\n' }), schema({ enumAttrs: '  @@map("e2")\n' })));
test('enum @@schema is drift', () =>
  drifts(schema({ enumAttrs: '  @@schema("auth")\n' }), schema({ enumAttrs: '  @@schema("public")\n' })));
test('enum @@schema public equals the omitted default', () => same(schema({ enumAttrs: '  @@schema("public")\n' }), schema()));

// ---- foreign keys: fields, references, onDelete, onUpdate
test('FK onDelete is drift', () => drifts(schema(), schema({ rel: 'onDelete: SetNull' })));
test('FK onUpdate is drift', () => drifts(schema({ rel: 'onDelete: Cascade, onUpdate: Cascade' }), schema({ rel: 'onDelete: Cascade, onUpdate: NoAction' })));
test('FK fields are drift', () => {
  const a = schema();
  drifts(a, a.replace('fields: [pid]', 'fields: [x]'));
});
test('FK references are drift', () => {
  const a = schema();
  drifts(a, a.replace('references: [id]', 'references: [id, id2]'));
});
test('FK target table is drift', () => {
  const a = schema();
  const other = a.replace('model k {', 'model q {\n  id String @id @db.Uuid\n  k  k[]\n}\n\nmodel k {').replace('p  p @relation', 'p  q @relation');
  drifts(a, other);
});
test('FK onDelete NoAction equals Restrict (both block the delete)', () =>
  same(schema({ rel: 'onDelete: NoAction' }), schema({ rel: 'onDelete: Restrict' })));
test('FK onDelete omitted equals Restrict for a required relation', () => same(schema({ rel: 'onUpdate: Cascade' }), schema({ rel: 'onDelete: Restrict, onUpdate: Cascade' })));
test('FK onDelete Cascade is not folded into Restrict', () => drifts(schema({ rel: 'onDelete: Cascade' }), schema({ rel: 'onDelete: NoAction' })));
test('FK constraint name (map:) is deliberately not compared', () =>
  same(schema({ rel: 'onDelete: Cascade, map: "fk_a"' }), schema({ rel: 'onDelete: Cascade, map: "fk_b"' })));
const dupFk = (rel2) => `  p2 p @relation(fields: [pid], references: [id], ${rel2})\n`;
test('FK multiplicity: a missing duplicate FK copy is drift', () => {
  const e = schema({ fields: dupFk('onDelete: Cascade') });
  assert.deepEqual(fwd(e, schema()).filter((s) => s.startsWith('missing_fk')).length, 1);
});
test('FK duplicates with different actions are order-independent', () => {
  const a = schema({ fields: dupFk('onDelete: SetNull') });
  const b = schema({ rel: 'onDelete: SetNull', fields: '' }).replace('p  p @relation(fields: [pid], references: [id], onDelete: SetNull)', 'p2 p @relation(fields: [pid], references: [id], onDelete: Cascade)\n  p  p @relation(fields: [pid], references: [id], onDelete: SetNull)');
  same(a, b);
});
test('FK duplicate whose action differs is drift', () =>
  drifts(schema({ fields: dupFk('onDelete: SetNull') }), schema({ fields: dupFk('onDelete: Restrict') })));

// ---- fields: type, native type + args, optionality, list, default, @updatedAt, @map, @ignore
test('field type is drift', () => drifts(schema({ fields: '  z String\n' }), schema({ fields: '  z Int\n' })));
test('field native type is drift', () => drifts(schema({ fields: '  z String @db.Text\n' }), schema({ fields: '  z String @db.Uuid\n' })));
test('field native type argument is drift', () =>
  drifts(schema({ fields: '  z String @db.VarChar(10)\n' }), schema({ fields: '  z String @db.VarChar(20)\n' })));
test('field optionality is drift', () => drifts(schema({ fields: '  z String?\n' }), schema({ fields: '  z String\n' })));
test('field list is drift', () => drifts(schema({ fields: '  z String[]\n' }), schema({ fields: '  z String\n' })));
test('field default is drift', () => drifts(schema({ fields: '  z Int @default(1)\n' }), schema({ fields: '  z Int @default(2)\n' })));
test('field default removed is drift', () => drifts(schema({ fields: '  z Int @default(1)\n' }), schema({ fields: '  z Int\n' })));
// @updatedAt is applied by Prisma Client on write and has no DDL, so no introspection
// can report it: it is not a database fact. A real change next to it still drifts.
test('field @updatedAt is client-only: not drift, but a real change beside it is', () => {
  same(schema({ fields: '  z DateTime @updatedAt\n' }), schema({ fields: '  z DateTime\n' }));
  drifts(schema({ fields: '  z DateTime @updatedAt\n' }), schema({ fields: '  z String\n' }));
  drifts(schema({ fields: '  z DateTime? @updatedAt @default(now())\n' }), schema({ fields: '  z DateTime @default(now())\n' }));
});
// String=text and Json=jsonb are Prisma's PostgreSQL defaults, so spelling one out is
// the same column; every other native type stays compared.
test('field native type equal to the PostgreSQL default is not drift', () => {
  same(schema({ fields: '  z String @db.Text\n  j Json @db.JsonB\n' }), schema({ fields: '  z String\n  j Json\n' }));
  same(schema({ fields: '  z String[] @db.Text\n' }), schema({ fields: '  z String[]\n' }));
  drifts(schema({ fields: '  j Json @db.Json\n' }), schema({ fields: '  j Json\n' }));
  drifts(schema({ fields: '  z String @db.Text\n' }), schema({ fields: '  z String @db.VarChar(10)\n' }));
});
test('field @map (DB column name) is drift', () =>
  drifts(schema({ fields: '  z String @map("zz")\n' }), schema({ fields: '  z String @map("yy")\n' })));
test('field @ignore is drift', () => drifts(schema({ fields: '  z String @ignore\n' }), schema({ fields: '  z String\n' })));

// ---- models: @@map, @@schema, @@ignore
test('model @@map (table name) is drift', () =>
  drifts(schema({ model: '  @@map("k1")\n' }), schema({ model: '  @@map("k2")\n' })));
test('model @@schema is drift', () =>
  drifts(schema({ model: '  @@schema("auth")\n' }), schema({ model: '  @@schema("public")\n' })));
test('model @@ignore is drift', () => drifts(schema({ model: '  @@ignore\n' }), schema()));

// ---- whitespace INSIDE quoted strings is significant (round-29)
test('field default differing only in inner whitespace is drift', () =>
  drifts(schema({ fields: '  z String @default("a  b")\n' }), schema({ fields: '  z String @default("a b")\n' })));
test('field dbgenerated body differing only in inner whitespace is drift', () =>
  drifts(schema({ fields: '  z String @default(dbgenerated("f(a,  b)"))\n' }), schema({ fields: '  z String @default(dbgenerated("f(a, b)"))\n' })));
test('index where predicate differing only in inner whitespace is drift', () =>
  drifts(withIdx('@@index([x], where: "a  = 1")'), withIdx('@@index([x], where: "a = 1")')));
test('whitespace outside quotes stays insignificant', () =>
  same(schema({ fields: '  z   String   @default("a b")\n' }), schema({ fields: '  z String @default("a b")\n' })));
