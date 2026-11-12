// Run: node --test supabase/migrations/tests/library_titles_backfill.test.mjs
// Applies the real backfill migration to in-process Postgres (PGlite) over the
// library_books and library_titles shape it reads and writes, and checks that
// every unlinked book gets exactly one title in its own tenant and school, that a
// second run changes nothing, and that a book already linked keeps its title.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = join(
  here,
  '..',
  '20261110124200_library_titles_backfill.sql',
);

const TENANT_A = '10000000-0000-4000-8000-000000000001';
const TENANT_B = '10000000-0000-4000-8000-000000000002';
const SCHOOL_A = '20000000-0000-4000-8000-000000000001';
const SCHOOL_B = '20000000-0000-4000-8000-000000000002';
const BOOK_1 = '30000000-0000-4000-8000-000000000001';
const BOOK_2 = '30000000-0000-4000-8000-000000000002';
const BOOK_LINKED = '30000000-0000-4000-8000-000000000003';
const EXISTING_TITLE = '40000000-0000-4000-8000-000000000003';

// Column names and types from backend/prisma/schema.prisma (library_books and
// library_titles). Foreign keys to tenants/organizations are omitted: the
// backfill does not read them.
const schema = `
  CREATE TABLE public.library_titles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    organization_id UUID NOT NULL,
    title VARCHAR(500) NOT NULL,
    author VARCHAR(255),
    isbn VARCHAR(20),
    publisher VARCHAR(255),
    publication_year INTEGER,
    edition VARCHAR(100),
    category VARCHAR(50) NOT NULL,
    subject VARCHAR(255),
    language VARCHAR(10) NOT NULL DEFAULT 'en',
    is_active BOOLEAN NOT NULL DEFAULT true
  );
  CREATE TABLE public.library_books (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    organization_id UUID NOT NULL,
    title VARCHAR(500) NOT NULL,
    author VARCHAR(255),
    isbn VARCHAR(20),
    publisher VARCHAR(255),
    publication_year INTEGER,
    edition VARCHAR(100),
    category VARCHAR(50) NOT NULL,
    subject VARCHAR(255),
    language VARCHAR(10),
    is_active BOOLEAN,
    total_copies INTEGER NOT NULL DEFAULT 1,
    available_copies INTEGER NOT NULL DEFAULT 1,
    title_id UUID REFERENCES public.library_titles(id)
  );
  INSERT INTO public.library_titles (id, tenant_id, organization_id, title, category)
  VALUES ('${EXISTING_TITLE}', '${TENANT_B}', '${SCHOOL_B}', 'Already linked', 'reference');
  INSERT INTO public.library_books
    (id, tenant_id, organization_id, title, author, isbn, publisher, publication_year,
     edition, category, subject, language, is_active, total_copies, available_copies, title_id)
  VALUES
    ('${BOOK_1}', '${TENANT_A}', '${SCHOOL_A}', 'Atlas of Rivers', 'A. Mensah', '9780000000001',
     'River Press', 2019, '2', 'reference', 'geography', 'en', true, 3, 2, NULL),
    ('${BOOK_2}', '${TENANT_B}', '${SCHOOL_B}', 'Biology Lower Secondary', NULL, NULL,
     NULL, NULL, NULL, 'textbook', 'biology', NULL, NULL, 1, 1, NULL),
    ('${BOOK_LINKED}', '${TENANT_A}', '${SCHOOL_A}', 'Linked already', NULL, NULL,
     NULL, NULL, NULL, 'reference', NULL, 'fr', true, 1, 1, '${EXISTING_TITLE}');
`;

async function freshDb(t) {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(schema);
  return db;
}

test('gives each unlinked book exactly one title in its own tenant and school, copying its fields', async (t) => {
  const db = await freshDb(t);
  await db.exec(await readFile(migrationPath, 'utf8'));

  const books = await db.query(
    'SELECT id, tenant_id, organization_id, title_id FROM public.library_books ORDER BY id',
  );
  const linked = books.rows.find((row) => row.id === BOOK_1);
  assert.ok(linked.title_id, 'book 1 must now point at a title');
  const title = await db.query(
    'SELECT * FROM public.library_titles WHERE id = $1',
    [linked.title_id],
  );
  assert.equal(title.rows.length, 1);
  assert.equal(title.rows[0].tenant_id, TENANT_A);
  assert.equal(title.rows[0].organization_id, SCHOOL_A);
  assert.equal(title.rows[0].title, 'Atlas of Rivers');
  assert.equal(title.rows[0].author, 'A. Mensah');
  assert.equal(title.rows[0].isbn, '9780000000001');
  assert.equal(title.rows[0].publication_year, 2019);
  assert.equal(title.rows[0].category, 'reference');
  assert.equal(title.rows[0].language, 'en');
  assert.equal(title.rows[0].is_active, true);

  const second = books.rows.find((row) => row.id === BOOK_2);
  assert.ok(second.title_id, 'book 2 must now point at a title');
  const second_title = await db.query(
    'SELECT tenant_id, organization_id, language, is_active FROM public.library_titles WHERE id = $1',
    [second.title_id],
  );
  assert.equal(second_title.rows[0].tenant_id, TENANT_B);
  assert.equal(second_title.rows[0].organization_id, SCHOOL_B);
  assert.equal(second_title.rows[0].language, 'en', 'a null language defaults to en');
  assert.equal(second_title.rows[0].is_active, true, 'a null is_active defaults to true');
  assert.notEqual(second.title_id, linked.title_id, 'one title per book, not shared');
});

test('is deterministic and idempotent: a second run creates nothing and keeps every id', async (t) => {
  const db = await freshDb(t);
  const migration = await readFile(migrationPath, 'utf8');
  await db.exec(migration);
  const firstTitles = await db.query(
    'SELECT id FROM public.library_titles ORDER BY id',
  );
  const firstLinks = await db.query(
    'SELECT id, title_id FROM public.library_books ORDER BY id',
  );

  await db.exec(migration);

  const secondTitles = await db.query(
    'SELECT id FROM public.library_titles ORDER BY id',
  );
  const secondLinks = await db.query(
    'SELECT id, title_id FROM public.library_books ORDER BY id',
  );
  assert.deepEqual(secondTitles.rows, firstTitles.rows);
  assert.deepEqual(secondLinks.rows, firstLinks.rows);
  assert.equal(firstTitles.rows.length, 3, 'one pre-existing title plus two backfilled');
});

test('leaves a book that already has a title pointing at that title, and writes no counter', async (t) => {
  const db = await freshDb(t);
  await db.exec(await readFile(migrationPath, 'utf8'));

  const linked = await db.query(
    'SELECT title_id, total_copies, available_copies FROM public.library_books WHERE id = $1',
    [BOOK_LINKED],
  );
  assert.equal(linked.rows[0].title_id, EXISTING_TITLE);
  assert.equal(linked.rows[0].total_copies, 1);
  assert.equal(linked.rows[0].available_copies, 1);
  const copies = await db.query(
    "SELECT COUNT(*)::int AS n FROM public.library_titles WHERE title = 'Linked already'",
  );
  assert.equal(copies.rows[0].n, 0, 'the linked book does not get a second title');
});
