import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

/**
 * BPA-LIBRARY (feature 23) migration, executed for real: the constraints, triggers,
 * grants, backfill and the rehearsed rollback of
 * supabase/migrations/20261027000100_bpa_library.sql on PostgreSQL (PGlite).
 *
 * The base schema below is only what the migration reads or alters: the tenant and
 * school tables and the four legacy library tables with their applied columns. The
 * browser-role / service-role grants are tested under a platform default ACL that
 * grants ALL on new tables (the Supabase default), because that is the situation in
 * which an additive GRANT silently widened the service role.
 */
const here = dirname(fileURLToPath(import.meta.url));
const migration = await readFile(
  join(here, '..', '20261027000100_bpa_library.sql'),
  'utf8',
);

const reversalRefMigration = await readFile(
  join(here, '..', '20261027000200_library_fine_appeal_reversal_ref_check.sql'),
  'utf8',
);

const freezeMigration = await readFile(
  join(here, '..', '20261027000300_library_fine_decided_freeze.sql'),
  'utf8',
);

const hardeningMigration = await readFile(
  join(here, '..', '20261027000400_library_integrity_hardening.sql'),
  'utf8',
);

const intentScopeMigration = await readFile(
  join(here, '..', '20261027000500_library_intent_school_scope.sql'),
  'utf8',
);

const legacyFineLoanLinkMigration = await readFile(
  join(here, '..', '20261027000600_library_legacy_fine_loan_link.sql'),
  'utf8',
);

const selectClosedMigration = await readFile(
  join(here, '..', '20261027000700_library_legacy_select_closed.sql'),
  'utf8',
);

const r37Migration = await readFile(
  join(here, '..', '20261027000800_library_review_r37_hardening.sql'),
  'utf8',
);

const r38HardeningMigration = await readFile(
  join(here, '..', '20261027000900_library_review_r38_hardening.sql'),
  'utf8',
);
const legacyHoldSchoolMigration = await readFile(
  join(here, '..', '20261027001000_library_legacy_hold_school_shape.sql'),
  'utf8',
);
const r38Migration = `${r38HardeningMigration}\n${legacyHoldSchoolMigration}`;
const r43Migration = await readFile(
  join(here, '..', '20261027001100_library_review_r43_integrity.sql'),
  'utf8',
);
const r44Migration = await readFile(
  join(here, '..', '20261027001200_library_review_r44_integrity.sql'),
  'utf8',
);

// The wave-D shared_resources table the R37 migration reconciles.
const sharedResourcesDdl = `
  CREATE TABLE public.shared_resources (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    school_id uuid, organization_id uuid, title text NOT NULL,
    is_published boolean NOT NULL DEFAULT false, deleted_at timestamptz
  );`;

const ids = {
  tenantKes: '20000000-0000-4000-8000-000000000001',
  tenantUgx: '20000000-0000-4000-8000-000000000002',
  tenantBad: '20000000-0000-4000-8000-000000000003',
  schoolA: '30000000-0000-4000-8000-000000000001',
  schoolB: '30000000-0000-4000-8000-000000000002',
  schoolUgx: '30000000-0000-4000-8000-000000000003',
  schoolBad: '30000000-0000-4000-8000-000000000004',
  user: '40000000-0000-4000-8000-000000000001',
  user2: '40000000-0000-4000-8000-000000000002',
  student: '50000000-0000-4000-8000-000000000001',
  bookKes: '60000000-0000-4000-8000-000000000001',
  bookInactive: '60000000-0000-4000-8000-000000000002',
  bookUgx: '60000000-0000-4000-8000-000000000003',
  bookBad: '60000000-0000-4000-8000-000000000004',
};
const uuid = (n) => `70000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

async function baseSchema({ defaultAcl = true } = {}) {
  const db = new PGlite();
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    ${
      defaultAcl
        ? `ALTER DEFAULT PRIVILEGES IN SCHEMA public
             GRANT ALL ON TABLES TO anon, authenticated, service_role;`
        : ''
    }
    CREATE TABLE public.tenants (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name text NOT NULL,
      currency text
    );
    CREATE TABLE public.organizations (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
      name text NOT NULL
    );
    CREATE TABLE public.library_books (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
      organization_id uuid NOT NULL REFERENCES public.organizations(id),
      title varchar(500) NOT NULL,
      author varchar(255), isbn varchar(20), publisher varchar(255),
      publication_year integer, edition varchar(100),
      category varchar(50) NOT NULL, subject varchar(255),
      language varchar(10) DEFAULT 'en',
      condition varchar(50), shelf_location varchar(100),
      total_copies integer DEFAULT 1, available_copies integer DEFAULT 1,
      is_active boolean DEFAULT true,
      created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
    );
    CREATE TABLE public.library_borrowings (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL,
      book_id uuid NOT NULL REFERENCES public.library_books(id) ON DELETE CASCADE,
      borrower_type varchar(50) NOT NULL, borrower_id uuid NOT NULL,
      borrowed_date date NOT NULL, due_date date NOT NULL, returned_date date,
      issued_by uuid NOT NULL,
      created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
    );
    CREATE TABLE public.library_fines (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL,
      borrowing_id uuid NOT NULL REFERENCES public.library_borrowings(id) ON DELETE CASCADE,
      student_id uuid NOT NULL, fine_type varchar NOT NULL DEFAULT 'overdue',
      amount numeric(10,2) NOT NULL, status varchar(50) DEFAULT 'pending',
      created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
    );
    CREATE TABLE public.library_reservations (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
      book_id uuid NOT NULL REFERENCES public.library_books(id) ON DELETE CASCADE,
      student_id uuid, staff_id uuid,
      reservation_date timestamptz DEFAULT now(),
      expiry_date timestamptz NOT NULL,
      status varchar(50) DEFAULT 'active',
      fulfilled_date timestamptz, notes text,
      created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
    );
    ${sharedResourcesDdl}
  `);
  return db;
}

async function seedLegacy(db) {
  await db.exec(`
    INSERT INTO public.tenants (id, name, currency) VALUES
      ('${ids.tenantKes}', 'KES school', 'KES'),
      ('${ids.tenantUgx}', 'UGX school', 'UGX'),
      ('${ids.tenantBad}', 'No currency', 'XX');
    INSERT INTO public.organizations (id, tenant_id, name) VALUES
      ('${ids.schoolA}', '${ids.tenantKes}', 'School A'),
      ('${ids.schoolB}', '${ids.tenantKes}', 'School B'),
      ('${ids.schoolUgx}', '${ids.tenantUgx}', 'School U'),
      ('${ids.schoolBad}', '${ids.tenantBad}', 'School X');
    -- Three counted copies with one open loan; one retired title; a UGX title; a
    -- title in a tenant whose currency cannot be resolved.
    INSERT INTO public.library_books
      (id, tenant_id, organization_id, title, category, total_copies, available_copies, is_active, publication_year)
    VALUES
      ('${ids.bookKes}', '${ids.tenantKes}', '${ids.schoolA}', 'Things Fall Apart', 'fiction', 3, 2, true, 1958),
      ('${ids.bookInactive}', '${ids.tenantKes}', '${ids.schoolB}', 'Withdrawn', 'fiction', 1, 1, false, 99999),
      ('${ids.bookUgx}', '${ids.tenantUgx}', '${ids.schoolUgx}', 'Weep Not, Child', 'fiction', 1, 0, true, NULL),
      ('${ids.bookBad}', '${ids.tenantBad}', '${ids.schoolBad}', 'Unpriced', 'fiction', 1, 0, true, NULL);
    INSERT INTO public.library_borrowings
      (id, tenant_id, book_id, borrower_type, borrower_id, borrowed_date, due_date, returned_date, issued_by)
    VALUES
      ('${uuid(1)}', '${ids.tenantKes}', '${ids.bookKes}', 'student', '${ids.student}', '2026-04-01', '2026-04-15', NULL, '${ids.user}'),
      ('${uuid(2)}', '${ids.tenantKes}', '${ids.bookKes}', 'student', '${ids.student}', '2026-03-01', '2026-03-15', '2026-03-10', '${ids.user}'),
      ('${uuid(3)}', '${ids.tenantUgx}', '${ids.bookUgx}', 'student', '${ids.student}', '2026-04-01', '2026-04-15', NULL, '${ids.user}'),
      ('${uuid(4)}', '${ids.tenantBad}', '${ids.bookBad}', 'student', '${ids.student}', '2026-04-01', '2026-04-15', NULL, '${ids.user}');
    INSERT INTO public.library_fines (id, tenant_id, borrowing_id, student_id, amount, status) VALUES
      ('${uuid(11)}', '${ids.tenantKes}', '${uuid(1)}', '${ids.student}', 12.50, 'pending'),
      ('${uuid(12)}', '${ids.tenantUgx}', '${uuid(3)}', '${ids.student}', 5000, 'pending'),
      ('${uuid(13)}', '${ids.tenantBad}', '${uuid(4)}', '${ids.student}', 7.00, 'pending'),
      ('${uuid(14)}', '${ids.tenantKes}', '${uuid(2)}', '${ids.student}', 3.00, 'paid'),
      ('${uuid(15)}', '${ids.tenantKes}', '${uuid(1)}', '${ids.student}', 99999999.99, 'pending');
    INSERT INTO public.library_reservations (id, tenant_id, book_id, student_id, expiry_date)
    VALUES ('${uuid(21)}', '${ids.tenantKes}', '${ids.bookKes}', '${ids.student}', '2026-12-01');
  `);
}

const rows = async (db, sql, params) => (await db.query(sql, params)).rows;
const code = async (db, sql, params) => {
  try {
    await db.query(sql, params);
    return null;
  } catch (error) {
    return error.code ?? error.message;
  }
};

/** A title, a copy and a borrower-ready school-A fixture on a migrated database. */
async function migrated(options) {
  const db = await baseSchema(options);
  await seedLegacy(db);
  await db.exec(migration);
  return db;
}

async function fixture(db) {
  const title = (await rows(db, `
    INSERT INTO public.library_titles (tenant_id, organization_id, title, category)
    VALUES ('${ids.tenantKes}', '${ids.schoolA}', 'Fixture', 'fiction') RETURNING id`))[0].id;
  const copy = (await rows(db, `
    INSERT INTO public.library_copies (tenant_id, organization_id, title_id, copy_identifier)
    VALUES ('${ids.tenantKes}', '${ids.schoolA}', '${title}', 'FX-1') RETURNING id`))[0].id;
  return { title, copy };
}

test('R23 backfills titles, generated copies, open loans and exact minor-unit obligations, and quarantines what it cannot resolve', async () => {
  const db = await migrated();
  try {
    const titles = await rows(db, `SELECT count(*)::int AS n FROM public.library_titles`);
    assert.equal(titles[0].n, 4);
    // The legacy book id is kept so existing references keep resolving; an
    // impossible publication year is dropped rather than failing the migration.
    assert.deepEqual(
      await rows(db, `SELECT publication_year FROM public.library_titles WHERE id = '${ids.bookInactive}'`),
      [{ publication_year: null }],
    );
    const copies = await rows(db, `
      SELECT title_id::text, custody_state, generated, copy_identifier, retired_at IS NOT NULL AS retired
      FROM public.library_copies WHERE title_id = '${ids.bookKes}' ORDER BY copy_identifier`);
    assert.equal(copies.length, 3);
    assert.deepEqual(copies.map((c) => c.custody_state), ['ON_LOAN', 'AVAILABLE', 'AVAILABLE']);
    assert.ok(copies.every((c) => c.generated && /^LEGACY-[0-9A-F]{32}-000000000\d$/.test(c.copy_identifier)));
    assert.deepEqual(
      await rows(db, `SELECT custody_state, retired_at IS NOT NULL AS retired FROM public.library_copies WHERE title_id = '${ids.bookInactive}'`),
      [{ custody_state: 'RETIRED', retired: true }],
    );
    // The open borrowing became exactly one open loan on the on-loan copy.
    const loans = await rows(db, `
      SELECT legacy_borrowing_id::text, returned_at FROM public.library_loans ORDER BY legacy_borrowing_id`);
    assert.equal(loans.length, 3);
    assert.ok(loans.every((l) => l.returned_at === null));
    // KES 12.50 -> 1250 (two decimals), UGX 5000 -> 5000 (none); a paid fine and a
    // fine in an unusable currency become no obligation, the latter is quarantined.
    assert.deepEqual(
      await rows(db, `SELECT currency, amount_minor, policy_version, state FROM public.library_fine_obligations ORDER BY currency`),
      [
        { currency: 'KES', amount_minor: 1250, policy_version: 'legacy_policy', state: 'ASSESSED' },
        { currency: 'UGX', amount_minor: 5000, policy_version: 'legacy_policy', state: 'ASSESSED' },
      ],
    );
    assert.deepEqual(
      await rows(db, `SELECT source_table, source_id::text, reason, organization_id::text FROM public.library_backfill_quarantine ORDER BY source_id`),
      [
        { source_table: 'library_fines', source_id: uuid(13), reason: 'currency_unresolved', organization_id: ids.schoolBad },
        { source_table: 'library_fines', source_id: uuid(15), reason: 'amount_out_of_range', organization_id: ids.schoolA },
      ],
    );
    // The legacy hold keeps working and inherits its school from its title.
    assert.deepEqual(
      await rows(db, `SELECT organization_id::text, target_kind FROM public.library_reservations WHERE id = '${uuid(21)}'`),
      [{ organization_id: ids.schoolA, target_kind: null }],
    );
    // A legacy fine is not appealable: no policy row exists for the marker policy.
    assert.equal(
      (await rows(db, `SELECT count(*)::int AS n FROM public.library_fine_policy_versions`))[0].n,
      0,
    );
  } finally {
    await db.close();
  }
});

test('R23 never lets a copy that is physically out look available, and quarantines the borrowings and fines it cannot place', async () => {
  const db = await baseSchema();
  try {
    await seedLegacy(db);
    await db.exec(`
      -- legacy borrower_type is free text: 'guest' is neither student nor staff.
      INSERT INTO public.library_borrowings
        (id, tenant_id, book_id, borrower_type, borrower_id, borrowed_date, due_date, returned_date, issued_by)
      VALUES
        ('${uuid(31)}', '${ids.tenantKes}', '${ids.bookKes}', 'guest', '${ids.user2}', '2026-04-02', '2026-04-16', NULL, '${ids.user}'),
        -- a borrowing whose tenant differs from its title's tenant
        ('${uuid(32)}', '${ids.tenantUgx}', '${ids.bookKes}', 'student', '${ids.student}', '2026-04-03', '2026-04-17', NULL, '${ids.user}'),
        ('${uuid(33)}', '${ids.tenantUgx}', '${ids.bookKes}', 'student', '${ids.student}', '2026-03-03', '2026-03-17', '2026-03-10', '${ids.user}'),
        -- legacy VARCHAR(50): a 30-character free-text type must be storable
        ('${uuid(35)}', '${ids.tenantKes}', '${ids.bookKes}', 'visiting_external_researcher', '${ids.user2}', '2026-04-04', '2026-04-18', NULL, '${ids.user}');
      INSERT INTO public.library_fines (id, tenant_id, borrowing_id, student_id, amount, status)
      VALUES ('${uuid(34)}', '${ids.tenantKes}', '${uuid(33)}', '${ids.student}', 4.00, 'pending');
    `);
    await db.exec(migration);
    // Three open KES borrowings (student, guest, 28-char type): three copies are ON_LOAN.
    assert.deepEqual(
      (await rows(db, `SELECT custody_state FROM public.library_copies WHERE title_id = '${ids.bookKes}' ORDER BY copy_identifier`)).map((c) => c.custody_state),
      ['ON_LOAN', 'ON_LOAN', 'ON_LOAN'],
    );
    // Only the supported borrower becomes a loan; the guest borrowing is quarantined.
    assert.deepEqual(
      await rows(db, `SELECT legacy_borrowing_id::text AS id FROM public.library_loans WHERE tenant_id = '${ids.tenantKes}' ORDER BY 1`),
      [{ id: uuid(1) }],
    );
    assert.deepEqual(
      await rows(db, `SELECT source_table, source_id::text, reason, organization_id::text FROM public.library_backfill_quarantine WHERE source_id IN ('${uuid(31)}', '${uuid(32)}', '${uuid(34)}', '${uuid(35)}') ORDER BY source_id`),
      [
        { source_table: 'library_borrowings', source_id: uuid(31), reason: 'borrower_type_unsupported', organization_id: ids.schoolA },
        { source_table: 'library_borrowings', source_id: uuid(32), reason: 'title_unresolved', organization_id: null },
        { source_table: 'library_fines', source_id: uuid(34), reason: 'borrowing_unresolved', organization_id: null },
        { source_table: 'library_borrowings', source_id: uuid(35), reason: 'borrower_type_unsupported', organization_id: ids.schoolA },
      ],
    );
    // A legacy row maps to at most one loan and one obligation.
    assert.equal(
      await code(db, `
        INSERT INTO public.library_loans
          (tenant_id, organization_id, copy_id, borrower_type, borrower_id, due_on, loaned_by, intent_id, legacy_borrowing_id, returned_at, returned_by)
        SELECT tenant_id, organization_id, copy_id, borrower_type, borrower_id, due_on, loaned_by, gen_random_uuid(), legacy_borrowing_id, now(), loaned_by
        FROM public.library_loans WHERE legacy_borrowing_id = '${uuid(1)}'`),
      '23505',
    );
    assert.equal(
      await code(db, `
        INSERT INTO public.library_fine_obligations
          (tenant_id, organization_id, source_kind, source_id, borrower_type, borrower_id, amount_minor, currency, policy_version, ledger_ref, assessed_by, intent_id, legacy_fine_id)
        SELECT tenant_id, organization_id, source_kind, source_id, borrower_type, borrower_id, amount_minor, currency, policy_version, 'dup', assessed_by, gen_random_uuid(), legacy_fine_id
        FROM public.library_fine_obligations WHERE legacy_fine_id = '${uuid(11)}'`),
      '23505',
    );
  } finally {
    await db.close();
  }
});

test('R23 bounds the copy backfill: an unbounded legacy total_copies is quarantined and generates only the open-loan copies', async () => {
  const db = await baseSchema();
  try {
    await seedLegacy(db);
    await db.exec(`
      INSERT INTO public.library_books
        (id, tenant_id, organization_id, title, category, total_copies, available_copies, is_active)
      VALUES
        ('${uuid(41)}', '${ids.tenantKes}', '${ids.schoolA}', 'Huge', 'fiction', 2147483647, 0, true),
        ('${uuid(42)}', '${ids.tenantKes}', '${ids.schoolA}', 'Negative', 'fiction', -5, 0, true),
        ('${uuid(43)}', '${ids.tenantKes}', '${ids.schoolA}', 'AtCap', 'fiction', 0, 0, true);
      INSERT INTO public.library_borrowings
        (id, tenant_id, book_id, borrower_type, borrower_id, borrowed_date, due_date, returned_date, issued_by)
      VALUES
        ('${uuid(44)}', '${ids.tenantKes}', '${uuid(41)}', 'student', '${ids.student}', '2026-04-01', '2026-04-15', NULL, '${ids.user}');
    `);
    await db.exec(migration);
    assert.deepEqual(
      await rows(db, `SELECT custody_state FROM public.library_copies WHERE title_id = '${uuid(41)}'`),
      [{ custody_state: 'ON_LOAN' }],
    );
    assert.equal(
      (await rows(db, `SELECT count(*)::int AS n FROM public.library_copies WHERE title_id = '${uuid(42)}'`))[0].n,
      0,
    );
    assert.deepEqual(
      await rows(db, `SELECT source_table, source_id::text, reason, organization_id::text FROM public.library_backfill_quarantine WHERE reason = 'total_copies_out_of_range' ORDER BY source_id`),
      [
        { source_table: 'library_books', source_id: uuid(41), reason: 'total_copies_out_of_range', organization_id: ids.schoolA },
        { source_table: 'library_books', source_id: uuid(42), reason: 'total_copies_out_of_range', organization_id: ids.schoolA },
      ],
    );
  } finally {
    await db.close();
  }
});

test('R23 library migrations sort after every migration already at the base', async () => {
  const names = (await readdir(join(here, '..'))).filter((n) => /^\d{14}_.*\.sql$/.test(n));
  const baseLatest = '20261026160900_conversation_insert_policies_authenticated_only.sql';
  assert.ok(names.includes(baseLatest));
  const mine = names.filter((n) => /_(bpa_library|library_.*)\.sql$/.test(n) && n !== '20260718040000_library_reservations_active_unique_index.sql');
  assert.ok(mine.length >= 7, 'the library migrations must exist');
  for (const n of mine) assert.ok(n > baseLatest, `${n} must sort after the newest base migration`);
  assert.ok(
    names.indexOf('20261027000100_bpa_library.sql') < names.indexOf('20261027000200_library_fine_appeal_reversal_ref_check.sql'),
  );
});

test('R23 keeps the legacy tables unchanged (expand only) apart from the extended reservations', async () => {
  const db = await migrated();
  try {
    assert.equal((await rows(db, `SELECT count(*)::int AS n FROM public.library_books`))[0].n, 4);
    assert.deepEqual(
      (await rows(db, `
        SELECT column_name FROM information_schema.columns
        WHERE table_schema='public' AND table_name='library_books' AND column_name IN ('total_copies','available_copies')
        ORDER BY column_name`)).map((c) => c.column_name),
      ['available_copies', 'total_copies'],
    );
    const added = await rows(db, `
      SELECT column_name, is_nullable FROM information_schema.columns
      WHERE table_schema='public' AND table_name='library_reservations'
        AND column_name IN ('organization_id','target_kind','target_id','intent_id','book_id')
      ORDER BY column_name`);
    // organization_id stays NULLABLE (legacy rows) and book_id becomes optional.
    assert.deepEqual(added, [
      { column_name: 'book_id', is_nullable: 'YES' },
      { column_name: 'intent_id', is_nullable: 'YES' },
      { column_name: 'organization_id', is_nullable: 'YES' },
      { column_name: 'target_id', is_nullable: 'YES' },
      { column_name: 'target_kind', is_nullable: 'YES' },
    ]);
  } finally {
    await db.close();
  }
});

test('R23 narrows service_role to exactly the verbs each table needs, even under a platform default ACL granting ALL', async () => {
  const db = await migrated({ defaultAcl: true });
  try {
    const verbs = async (role, table) =>
      (await rows(db, `
        SELECT v FROM unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE']) v
        WHERE has_table_privilege('${role}', 'public.${table}', v)`)).map((r) => r.v);
    for (const table of [
      'library_titles', 'library_copies', 'library_licences', 'library_loans',
      'library_losses', 'library_fine_obligations', 'library_fine_appeals', 'library_intents',
    ]) {
      assert.deepEqual(await verbs('service_role', table), ['SELECT', 'INSERT', 'UPDATE'], table);
    }
    for (const table of ['library_custody_transitions', 'library_loss_versions', 'library_fine_policy_versions']) {
      assert.deepEqual(await verbs('service_role', table), ['SELECT', 'INSERT'], table);
    }
    assert.deepEqual(await verbs('service_role', 'library_backfill_quarantine'), ['SELECT']);
    for (const role of ['anon', 'authenticated']) {
      for (const table of [
        'library_titles', 'library_copies', 'library_licences', 'library_custody_transitions',
        'library_loans', 'library_losses', 'library_loss_versions', 'library_fine_policy_versions',
        'library_fine_obligations', 'library_fine_appeals', 'library_intents', 'library_backfill_quarantine',
      ]) {
        assert.deepEqual(await verbs(role, table), [], `${role} on ${table}`);
      }
    }
    // RLS is on for every new table, with no policy to open it.
    const tables = (await rows(db, `
      SELECT relname, relrowsecurity,
        (SELECT count(*)::int FROM pg_policy p WHERE p.polrelid = c.oid) AS policies
      FROM pg_class c WHERE relnamespace = 'public'::regnamespace AND relname LIKE 'library\\_%' ESCAPE '\\'
        AND relkind = 'r' AND relname NOT IN ('library_books','library_borrowings','library_fines','library_reservations')`));
    assert.equal(tables.length, 12);
    assert.ok(tables.every((t) => t.relrowsecurity && t.policies === 0), JSON.stringify(tables));
  } finally {
    await db.close();
  }
});

test('R23 enforces the custody constraints below the application', async () => {
  const db = await migrated();
  try {
    const { title, copy } = await fixture(db);
    // Scope: a copy cannot be filed under a school while pointing at another school's title.
    assert.equal(
      await code(db, `INSERT INTO public.library_copies (tenant_id, organization_id, title_id, copy_identifier)
        VALUES ('${ids.tenantKes}', '${ids.schoolB}', '${title}', 'FX-2')`),
      '23503',
    );
    // A school must belong to the tenant it is filed under.
    assert.equal(
      await code(db, `INSERT INTO public.library_titles (tenant_id, organization_id, title, category)
        VALUES ('${ids.tenantUgx}', '${ids.schoolA}', 'X', 'c')`),
      '23503',
    );
    // A NULL school is never a wildcard.
    assert.equal(
      await code(db, `INSERT INTO public.library_titles (tenant_id, organization_id, title, category)
        VALUES ('${ids.tenantKes}', NULL, 'X', 'c')`),
      '23502',
    );
    // Identifier: unique per (tenant, school), upper-case, bounded alphabet; state is closed.
    assert.equal(
      await code(db, `INSERT INTO public.library_copies (tenant_id, organization_id, title_id, copy_identifier)
        VALUES ('${ids.tenantKes}', '${ids.schoolA}', '${title}', 'FX-1')`),
      '23505',
    );
    assert.equal(
      await code(db, `INSERT INTO public.library_copies (tenant_id, organization_id, title_id, copy_identifier)
        VALUES ('${ids.tenantKes}', '${ids.schoolA}', '${title}', 'lower case')`),
      '23514',
    );
    assert.equal(await code(db, `UPDATE public.library_copies SET custody_state = 'STOLEN' WHERE id = '${copy}'`), '23514');
    assert.equal(await code(db, `UPDATE public.library_copies SET custody_state = 'RETIRED' WHERE id = '${copy}'`), '23514'); // retired_at must agree
    // At most one open loan per copy.
    const loan = (n, returned) => `INSERT INTO public.library_loans
      (tenant_id, organization_id, copy_id, borrower_type, borrower_id, due_on, loaned_by, intent_id, returned_at, returned_by)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', '${copy}', 'student', '${ids.student}', current_date + 7,
        '${ids.user}', '${uuid(100 + n)}', ${returned ? 'now()' : 'NULL'}, ${returned ? `'${ids.user}'` : 'NULL'})`;
    assert.equal(await code(db, loan(1, false)), null);
    assert.equal(await code(db, loan(2, false)), '23505');
    assert.equal(await code(db, loan(3, true)), null); // history is unlimited
    // A returned loan needs its returner; a borrower type is closed.
    assert.equal(
      await code(db, `INSERT INTO public.library_loans (tenant_id, organization_id, copy_id, borrower_type, borrower_id, due_on, loaned_by, intent_id, returned_at)
        VALUES ('${ids.tenantKes}', '${ids.schoolA}', '${copy}', 'student', '${ids.student}', current_date, '${ids.user}', '${uuid(150)}', now())`),
      '23514',
    );
  } finally {
    await db.close();
  }
});

test('R23 keeps the custody history append-only, one committed transition per version, and the conflict preserved', async () => {
  const db = await migrated();
  try {
    const { copy } = await fixture(db);
    const move = (n, event, outcome, version) => `INSERT INTO public.library_custody_transitions
      (tenant_id, organization_id, target_kind, target_id, event, from_state, to_state, outcome, reason,
       expected_version, resulting_version, intent_id, actor_id)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', 'COPY', '${copy}', '${event}', 'AVAILABLE', 'ON_LOAN', '${outcome}',
        ${outcome === 'CONFLICTED' ? `'COPY_NO_LONGER_AVAILABLE'` : 'NULL'}, 1, ${version === null ? 'NULL' : version},
        '${uuid(200 + n)}', '${ids.user}')`;
    assert.equal(await code(db, move(1, 'LOAN', 'COMMITTED', 2)), null);
    // A second COMMITTED transition for the same resulting version is refused ...
    assert.equal(await code(db, move(2, 'LOAN', 'COMMITTED', 2)), '23505');
    // ... but the losing claim is KEPT, with its reason and no version.
    assert.equal(await code(db, move(3, 'LOAN', 'CONFLICTED', null)), null);
    assert.equal(await code(db, move(4, 'LOAN', 'CONFLICTED', 5)), '23514');
    // The event vocabulary is closed and includes the loss correction.
    assert.equal(await code(db, move(5, 'CORRECTION', 'COMMITTED', 3)), null);
    assert.equal(await code(db, move(6, 'DELETE', 'COMMITTED', 4)), '23514');
    // Append-only: no UPDATE, whatever the column.
    assert.equal(
      await code(db, `UPDATE public.library_custody_transitions SET reason = 'edited' WHERE outcome = 'CONFLICTED'`),
      '23514',
    );
    // An intent is used once per tenant.
    assert.equal(await code(db, move(1, 'RETURN', 'COMMITTED', 9)), '23505');
  } finally {
    await db.close();
  }
});

test('R23 enforces reservation shape: one live claim per copy, a claim names its school, and a legacy hold still validates', async () => {
  const db = await migrated();
  try {
    const { copy } = await fixture(db);
    const claim = (n, extra = {}) => {
      const v = {
        org: `'${ids.schoolA}'`, kind: `'COPY'`, target: `'${copy}'`, student: `'${ids.student}'`,
        staff: 'NULL', book: 'NULL', intent: `'${uuid(300 + n)}'`, status: `'active'`, ...extra,
      };
      return `INSERT INTO public.library_reservations
        (tenant_id, organization_id, target_kind, target_id, student_id, staff_id, book_id, intent_id, status, expiry_date)
        VALUES ('${ids.tenantKes}', ${v.org}, ${v.kind}, ${v.target}, ${v.student}, ${v.staff}, ${v.book},
          ${v.intent}, ${v.status}, now() + interval '1 day')`;
    };
    assert.equal(await code(db, claim(1)), null);
    assert.equal(await code(db, claim(2)), '23505'); // one active claim per copy
    assert.equal(await code(db, claim(3, { status: `'cancelled'` })), null); // history is unlimited
    assert.equal(await code(db, claim(4, { org: 'NULL' })), '23514'); // a claim names its school
    assert.equal(await code(db, claim(5, { student: 'NULL' })), '23514'); // exactly one borrower
    assert.equal(await code(db, claim(6, { staff: `'${ids.user2}'` })), '23514');
    assert.equal(await code(db, claim(7, { kind: `'SHELF'` })), '23514');
    assert.equal(await code(db, claim(8, { book: `'${ids.bookKes}'` })), '23514'); // not both shapes
    // A legacy hold (no target_kind, a book, no school required) is still valid.
    assert.equal(
      await code(db, `INSERT INTO public.library_reservations (tenant_id, book_id, student_id, expiry_date)
        VALUES ('${ids.tenantKes}', '${ids.bookKes}', '${ids.student}', now() + interval '1 day')`),
      null,
    );
    // The same intent cannot create two claims.
    assert.equal(await code(db, claim(1, { status: `'expired'` })), '23505');
  } finally {
    await db.close();
  }
});

test('R23 keeps a loss a versioned fact: a reviewer is never the recorder and the version chain has no gaps', async () => {
  const db = await migrated();
  try {
    const { copy } = await fixture(db);
    const loss = (await rows(db, `
      INSERT INTO public.library_losses (tenant_id, organization_id, copy_id)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', '${copy}') RETURNING id`))[0].id;
    const version = (n, v, extra = '', supersedes = v === 1 ? 'NULL' : v - 1) => `INSERT INTO public.library_loss_versions
      (tenant_id, organization_id, loss_id, version, kind, notes, recorded_by, ${extra ? 'reviewed_by, review_decision, ' : ''}
       supersedes_version, custody_evidence, intent_id)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', '${loss}', ${v}, 'LOST', 'n', '${ids.user}',
        ${extra ? `${extra}, ` : ''}${supersedes}, '{}'::jsonb, '${uuid(400 + n)}')`;
    assert.equal(await code(db, version(1, 1)), null);
    // A correction must name the version it supersedes (the previous one), and a
    // first version supersedes nothing.
    assert.equal(await code(db, version(2, 2, '', 'NULL')), '23514');
    assert.equal(await code(db, version(2, 3, '', 1)), '23514');
    assert.equal(await code(db, version(6, 1, '', 1)), '23514');
    assert.equal(await code(db, version(1, 1)), '23505'); // one first version per loss
    assert.equal(await code(db, version(3, 2, `'${ids.user}', 'CONFIRM'`)), '23514'); // reviewer == recorder
    assert.equal(await code(db, version(4, 2, `'${ids.user2}', 'CONFIRM'`)), null);
    assert.equal(await code(db, version(5, 3, `'${ids.user2}', NULL`)), '23514'); // review pair
    assert.equal(
      await code(db, `UPDATE public.library_loss_versions SET notes = 'edited' WHERE version = 1`),
      '23514',
    );
  } finally {
    await db.close();
  }
});

test('R23 binds an obligation to one exact amount, a closed currency and one policy version, and the decider is never the assessor', async () => {
  const db = await migrated();
  try {
    const { copy } = await fixture(db);
    await db.exec(`
      INSERT INTO public.library_fine_policy_versions
        (tenant_id, organization_id, policy_version, currency, cap_minor, appeal_window_days, late_appeal_rule, approved_at, approved_by)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', '2026-T1', 'KES', 50000, 7, 'REFUSE', now(), '${ids.user}');`);
    assert.equal(
      await code(db, `UPDATE public.library_fine_policy_versions SET cap_minor = 1`),
      '23514',
    ); // signed policy versions are immutable
    assert.equal(
      await code(db, `INSERT INTO public.library_fine_policy_versions
        (tenant_id, organization_id, policy_version, currency, cap_minor, appeal_window_days, late_appeal_rule, approved_at, approved_by)
        VALUES ('${ids.tenantKes}', '${ids.schoolA}', '2026-T2', 'KES', 1, 7, 'DEFAULT_ACCEPT', now(), '${ids.user}')`),
      '23514',
    ); // no code default for a late appeal: only the two named rules
    const fine = (n, extra = {}) => {
      const v = { amount: 3000, currency: `'KES'`, state: `'ASSESSED'`, ...extra };
      return `INSERT INTO public.library_fine_obligations
        (tenant_id, organization_id, source_kind, source_id, loan_id, borrower_type, borrower_id, amount_minor, currency,
         policy_version, ledger_ref, state, assessed_by, intent_id)
        VALUES ('${ids.tenantKes}', '${ids.schoolA}', 'LOAN', '${copy}', NULL, 'student', '${ids.student}', ${v.amount},
          ${v.currency}, '2026-T1', 'LED-${n}', ${v.state}, '${ids.user}', '${uuid(500 + n)}') RETURNING id`;
    };
    const first = await rows(db, fine(1));
    assert.equal(await code(db, fine(2, { amount: 0 })), '23514');
    assert.equal(await code(db, fine(3, { amount: 2000000001 })), '23514');
    assert.equal(await code(db, fine(4, { currency: `'kes'` })), '23514');
    assert.equal(await code(db, fine(5, { currency: 'NULL' })), '23502');
    assert.equal(await code(db, fine(6, { state: `'PAID'` })), '23514');
    const appeal = (decidedBy) => `INSERT INTO public.library_fine_appeals
      (tenant_id, organization_id, fine_id, filed_by, reasoning, disputed_amount_minor, currency, filed_intent_id,
       state, decision, decision_reasoning, decided_by, decided_at, decision_intent_id)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', '${first[0].id}', '${ids.student}', 'returned on time', 3000, 'KES',
        '${uuid(600 + (decidedBy === ids.user ? 1 : 2))}', 'DECIDED', 'REVERSED', 'ok', '${decidedBy}', now(),
        '${uuid(610 + (decidedBy === ids.user ? 1 : 2))}')`;
    assert.equal(await code(db, appeal(ids.user)), '23514'); // the assessor cannot decide
    assert.equal(await code(db, appeal(ids.user2)), null);
  } finally {
    await db.close();
  }
});

test('R23 follow-up: a REVERSED appeal must name its correction, an UPHELD one need not, and the migration re-applies', async () => {
  const db = await migrated();
  try {
    await db.exec(reversalRefMigration);
    await db.exec(reversalRefMigration); // re-runnable
    const { copy } = await fixture(db);
    await db.exec(`
      INSERT INTO public.library_fine_policy_versions
        (tenant_id, organization_id, policy_version, currency, cap_minor, appeal_window_days, late_appeal_rule, approved_at, approved_by)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', '2026-T1', 'KES', 50000, 7, 'REFUSE', now(), '${ids.user}');`);
    const fine = async (n) =>
      (await rows(db, `INSERT INTO public.library_fine_obligations
        (tenant_id, organization_id, source_kind, source_id, loan_id, borrower_type, borrower_id, amount_minor, currency,
         policy_version, ledger_ref, state, assessed_by, intent_id)
        VALUES ('${ids.tenantKes}', '${ids.schoolA}', 'LOAN', '${copy}', NULL, 'student', '${ids.student}', 3000,
          'KES', '2026-T1', 'LED-${n}', 'ASSESSED', '${ids.user}', '${uuid(700 + n)}') RETURNING id`))[0].id;
    const decided = (fineId, n, decision, ref) => `INSERT INTO public.library_fine_appeals
      (tenant_id, organization_id, fine_id, filed_by, reasoning, disputed_amount_minor, currency, filed_intent_id,
       state, decision, decision_reasoning, decided_by, decided_at, decision_intent_id, correction_ledger_ref)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', '${fineId}', '${ids.student}', 'returned on time', 3000, 'KES',
        '${uuid(710 + n)}', 'DECIDED', '${decision}', 'ok', '${ids.user2}', now(), '${uuid(720 + n)}', ${ref})`;
    const a = await fine(1);
    assert.equal(await code(db, decided(a, 1, 'REVERSED', 'NULL')), '23514');
    assert.equal(await code(db, decided(a, 2, 'REVERSED', `'   '`)), '23514');
    assert.equal(await code(db, decided(a, 3, 'REVERSED', `'REV-LED-1'`)), null);
    const b = await fine(2);
    assert.equal(await code(db, decided(b, 4, 'UPHELD', 'NULL')), null);
  } finally {
    await db.close();
  }
});

test('R23 follow-up: a decided appeal and a fine\'s financial facts are frozen below the application, and the migration re-applies', async () => {
  const db = await migrated();
  try {
    await db.exec(freezeMigration);
    await db.exec(freezeMigration); // re-runnable
    const { copy } = await fixture(db);
    await db.exec(`
      INSERT INTO public.library_fine_policy_versions
        (tenant_id, organization_id, policy_version, currency, cap_minor, appeal_window_days, late_appeal_rule, approved_at, approved_by)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', '2026-T1', 'KES', 50000, 7, 'REFUSE', now(), '${ids.user}');`);
    const fine = (
      await rows(db, `INSERT INTO public.library_fine_obligations
        (tenant_id, organization_id, source_kind, source_id, loan_id, borrower_type, borrower_id, amount_minor, currency,
         policy_version, ledger_ref, state, assessed_by, intent_id)
        VALUES ('${ids.tenantKes}', '${ids.schoolA}', 'LOAN', '${copy}', NULL, 'student', '${ids.student}', 3000,
          'KES', '2026-T1', 'LED-F', 'ASSESSED', '${ids.user}', '${uuid(800)}') RETURNING id`)
    )[0].id;
    const update = (set) => `UPDATE public.library_fine_obligations SET ${set} WHERE id = '${fine}'`;
    assert.equal(await code(db, update('amount_minor = 1')), '23514');
    assert.equal(await code(db, update(`currency = 'UGX'`)), '23514');
    assert.equal(await code(db, update(`policy_version = 'other'`)), '23514');
    assert.equal(await code(db, update(`ledger_ref = 'LED-X'`)), '23514');
    assert.equal(await code(db, update(`state = 'DISPUTED', version = 2`)), null);

    const appeal = (
      await rows(db, `INSERT INTO public.library_fine_appeals
        (tenant_id, organization_id, fine_id, filed_by, reasoning, disputed_amount_minor, currency, filed_intent_id)
        VALUES ('${ids.tenantKes}', '${ids.schoolA}', '${fine}', '${ids.student}', 'returned on time', 3000, 'KES',
          '${uuid(801)}') RETURNING id`)
    )[0].id;
    const decide = (decision) => `UPDATE public.library_fine_appeals SET state = 'DECIDED', decision = '${decision}',
      decision_reasoning = 'ok', decided_by = '${ids.user2}', decided_at = now(), decision_intent_id = '${uuid(802)}',
      correction_ledger_ref = ${decision === 'REVERSED' ? `'REV-1'` : 'NULL'} WHERE id = '${appeal}'`;
    assert.equal(await code(db, decide('UPHELD')), null);
    assert.equal(await code(db, decide('REVERSED')), '23514');
    assert.equal(await code(db, `UPDATE public.library_fine_appeals SET decision_reasoning = 'x' WHERE id = '${appeal}'`), '23514');
    const [row] = await rows(db, `SELECT decision FROM public.library_fine_appeals WHERE id = '${appeal}'`);
    assert.equal(row.decision, 'UPHELD');
  } finally {
    await db.close();
  }
});

test('R23 rollback block drops everything it added, leaves the legacy data intact, and the migration re-applies cleanly', async () => {
  const db = await migrated();
  try {
    const before = await rows(db, `SELECT count(*)::int AS n FROM public.library_borrowings`);
    // Extract the rehearsed rollback (the commented BEGIN..COMMIT at the end of the file).
    const tail = migration.slice(migration.indexOf('-- ROLLBACK'));
    const body = tail
      .split('\n')
      .filter((line) => line.startsWith('-- ') && !line.startsWith('-- ==='))
      .map((line) => line.slice(3))
      .filter((line) => /^(BEGIN|COMMIT|DROP|DELETE|ALTER|  )/.test(line));
    assert.ok(body.join('\n').includes('DROP TABLE IF EXISTS public.library_titles'));
    await db.exec(body.join('\n'));
    const remaining = await rows(db, `
      SELECT relname FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r' AND relname LIKE 'library\\_%' ESCAPE '\\'
      ORDER BY relname`);
    assert.deepEqual(remaining.map((r) => r.relname), [
      'library_books', 'library_borrowings', 'library_fines', 'library_reservations',
    ]);
    assert.deepEqual(await rows(db, `SELECT count(*)::int AS n FROM public.library_borrowings`), before);
    // library_reservations is back to its legacy shape.
    assert.deepEqual(
      (await rows(db, `SELECT column_name FROM information_schema.columns
        WHERE table_schema='public' AND table_name='library_reservations' AND column_name IN ('organization_id','target_kind','intent_id')`)),
      [],
    );
    assert.equal(
      (await rows(db, `SELECT is_nullable FROM information_schema.columns WHERE table_name='library_reservations' AND column_name='book_id'`))[0].is_nullable,
      'NO',
    );
    // Forward recovery: the same file applies again and reproduces the backfill.
    await db.exec(migration);
    assert.equal((await rows(db, `SELECT count(*)::int AS n FROM public.library_titles`))[0].n, 4);
    assert.equal((await rows(db, `SELECT count(*)::int AS n FROM public.library_fine_obligations`))[0].n, 2);
  } finally {
    await db.close();
  }
});

test('R23 drops the legacy tenant-only write policies and keeps the tenant-scoped reads', async () => {
  const db = await baseSchema();
  try {
    await seedLegacy(db);
    const tables = ['library_books', 'library_borrowings', 'library_fines', 'library_reservations'];
    for (const table of tables) {
      await db.exec(`
        ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;
        CREATE POLICY "${table}_select_tenant" ON public.${table} FOR SELECT USING (true);
        CREATE POLICY "${table}_insert_tenant" ON public.${table} FOR INSERT WITH CHECK (true);
        CREATE POLICY "${table}_update_tenant" ON public.${table} FOR UPDATE USING (true);
        CREATE POLICY "${table}_delete_tenant" ON public.${table} FOR DELETE USING (true);`);
    }
    await db.exec(migration);
    const left = await rows(db, `
      SELECT c.relname, p.polcmd FROM pg_policy p JOIN pg_class c ON c.oid = p.polrelid
      WHERE c.relname = ANY($1) ORDER BY c.relname`, [tables]);
    assert.deepEqual(
      left,
      tables.slice().sort().map((relname) => ({ relname, polcmd: 'r' })),
    );
  } finally {
    await db.close();
  }
});

test('R23 follow-up: the assessor is frozen, an obligation names a loan of its own school, quarantine names a real school, and the migration re-applies', async () => {
  const db = await migrated();
  try {
    await db.exec(freezeMigration);
    await db.exec(hardeningMigration);
    await db.exec(hardeningMigration); // re-runnable
    const { copy } = await fixture(db);
    await db.exec(`
      INSERT INTO public.library_fine_policy_versions
        (tenant_id, organization_id, policy_version, currency, cap_minor, appeal_window_days, late_appeal_rule, approved_at, approved_by)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', '2026-T1', 'KES', 50000, 7, 'REFUSE', now(), '${ids.user}'),
             ('${ids.tenantKes}', '${ids.schoolB}', '2026-T1', 'KES', 50000, 7, 'REFUSE', now(), '${ids.user}');`);
    const loan = (
      await rows(db, `INSERT INTO public.library_loans
        (tenant_id, organization_id, copy_id, borrower_type, borrower_id, due_on, loaned_by, intent_id)
        VALUES ('${ids.tenantKes}', '${ids.schoolA}', '${copy}', 'student', '${ids.student}', current_date + 7,
          '${ids.user}', '${uuid(900)}') RETURNING id`)
    )[0].id;
    const fine = (n, { organization = ids.schoolA, loanId = 'NULL' } = {}) => `INSERT INTO public.library_fine_obligations
      (tenant_id, organization_id, source_kind, source_id, loan_id, borrower_type, borrower_id, amount_minor, currency,
       policy_version, ledger_ref, state, assessed_by, intent_id)
      VALUES ('${ids.tenantKes}', '${organization}', 'LOAN', '${copy}', ${loanId}, 'student', '${ids.student}', 3000,
        'KES', '2026-T1', 'LED-H${n}', 'ASSESSED', '${ids.user}', '${uuid(910 + n)}') RETURNING id`;

    // assessed_by is a frozen fact; moving the fine through its states is not.
    const own = (await rows(db, fine(1, { loanId: `'${loan}'` })))[0].id;
    assert.equal(await code(db, `UPDATE public.library_fine_obligations SET assessed_by = '${ids.user2}' WHERE id = '${own}'`), '23514');
    assert.equal(await code(db, `UPDATE public.library_fine_obligations SET state = 'DISPUTED', version = 2 WHERE id = '${own}'`), null);

    // loan_id: a loan of the same school, no loan (a LOSS source), but never an unknown loan or another school's.
    assert.equal(await code(db, fine(2, { loanId: `'${uuid(999)}'` })), '23503');
    assert.equal(await code(db, fine(3, { organization: ids.schoolB, loanId: `'${loan}'` })), '23503');
    assert.equal(await code(db, fine(4)), null);

    // quarantine: a named school must exist in the row's tenant; unresolved stays NULL.
    const quarantine = (n, organization, tenant = ids.tenantKes) => `INSERT INTO public.library_backfill_quarantine
      (tenant_id, organization_id, source_table, source_id, reason)
      VALUES ('${tenant}', ${organization}, 'library_fines', '${uuid(940 + n)}', 'test')`;
    assert.equal(await code(db, quarantine(1, `'${ids.schoolA}'`)), null);
    assert.equal(await code(db, quarantine(2, 'NULL')), null);
    assert.equal(await code(db, quarantine(3, `'${uuid(998)}'`)), '23503');
    assert.equal(await code(db, quarantine(4, `'${ids.schoolBad}'`)), '23503'); // a school of another tenant
    assert.deepEqual(
      await rows(db, `SELECT conname, convalidated FROM pg_constraint
        WHERE conname IN ('library_fine_obligations_loan_scope_fkey', 'library_backfill_quarantine_organization_fkey') ORDER BY conname`),
      [
        { conname: 'library_backfill_quarantine_organization_fkey', convalidated: true },
        { conname: 'library_fine_obligations_loan_scope_fkey', convalidated: true },
      ],
    );
  } finally {
    await db.close();
  }
});

test('R23 follow-up: stored rows that already violate the new keys do not fail the migration, which leaves them NOT VALID yet binds new rows', async () => {
  const db = await migrated();
  try {
    await db.exec(freezeMigration);
    const { copy } = await fixture(db);
    await db.exec(`
      INSERT INTO public.library_fine_policy_versions
        (tenant_id, organization_id, policy_version, currency, cap_minor, appeal_window_days, late_appeal_rule, approved_at, approved_by)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', '2026-T1', 'KES', 50000, 7, 'REFUSE', now(), '${ids.user}');
      INSERT INTO public.library_fine_obligations
        (tenant_id, organization_id, source_kind, source_id, loan_id, borrower_type, borrower_id, amount_minor, currency,
         policy_version, ledger_ref, state, assessed_by, intent_id)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', 'LOAN', '${copy}', '${uuid(997)}', 'student', '${ids.student}', 3000,
        'KES', '2026-T1', 'LED-ORPHAN', 'ASSESSED', '${ids.user}', '${uuid(996)}');`);
    await db.exec(hardeningMigration);
    assert.deepEqual(
      await rows(db, `SELECT convalidated FROM pg_constraint WHERE conname = 'library_fine_obligations_loan_scope_fkey'`),
      [{ convalidated: false }],
    );
    assert.equal(
      await code(db, `INSERT INTO public.library_fine_obligations
        (tenant_id, organization_id, source_kind, source_id, loan_id, borrower_type, borrower_id, amount_minor, currency,
         policy_version, ledger_ref, state, assessed_by, intent_id)
        VALUES ('${ids.tenantKes}', '${ids.schoolA}', 'LOAN', '${copy}', '${uuid(995)}', 'student', '${ids.student}', 3000,
          'KES', '2026-T1', 'LED-NEW', 'ASSESSED', '${ids.user}', '${uuid(994)}')`),
      '23503',
    );
  } finally {
    await db.close();
  }
});

test('R23 follow-up: an intent id belongs to one school, so a second school never collides with it, and the migration re-applies', async () => {
  const db = await migrated();
  try {
    await db.exec(freezeMigration);
    await db.exec(hardeningMigration);
    await db.exec(intentScopeMigration);
    await db.exec(intentScopeMigration); // re-runnable
    const intent = (organization, n) => `INSERT INTO public.library_intents
      (tenant_id, organization_id, intent_id, operation, actor_id, digest)
      VALUES ('${ids.tenantKes}', '${organization}', '${uuid(n)}', 'TEST', '${ids.user}', repeat('a', 64))`;
    assert.equal(await code(db, intent(ids.schoolA, 1500)), null);
    assert.equal(await code(db, intent(ids.schoolA, 1500)), '23505'); // the same school still collides
    assert.equal(await code(db, intent(ids.schoolB, 1500)), null); // another school does not

    const keyed = await rows(db, `SELECT c.conname, pg_get_constraintdef(c.oid) AS def FROM pg_constraint c
      WHERE c.conname = ANY($1) ORDER BY c.conname`, [[
      'library_intents_pkey', 'library_custody_transitions_intent_key', 'library_loans_intent_key',
      'library_loss_versions_intent_key', 'library_fine_obligations_intent_key', 'library_fine_appeals_filed_intent_key',
    ]]);
    assert.equal(keyed.length, 6);
    for (const { conname, def } of keyed) assert.match(def, /\(tenant_id, organization_id, \w*intent_id\)/, conname);
    const indexes = await rows(db, `SELECT indexname, indexdef FROM pg_indexes
      WHERE indexname IN ('library_reservations_tenant_intent_key', 'library_loans_return_intent_key', 'library_fine_appeals_decision_intent_key')`);
    assert.equal(indexes.length, 3);
    for (const { indexname, indexdef } of indexes) assert.match(indexdef, /\(tenant_id, organization_id, \w*intent_id\)/, indexname);
  } finally {
    await db.close();
  }
});

test('R23 follow-up: a legacy fine on an open borrowing names the loan, a returned borrowing keeps the explicit legacy link, and the repair re-applies', async () => {
  const db = await baseSchema();
  try {
    await seedLegacy(db);
    await db.exec(`
      INSERT INTO public.library_borrowings
        (id, tenant_id, book_id, borrower_type, borrower_id, borrowed_date, due_date, returned_date, issued_by)
      VALUES ('${uuid(41)}', '${ids.tenantKes}', '${ids.bookKes}', 'student', '${ids.student}', '2026-02-01', '2026-02-15', '2026-02-20', '${ids.user}');
      INSERT INTO public.library_fines (id, tenant_id, borrowing_id, student_id, amount, status)
      VALUES ('${uuid(42)}', '${ids.tenantKes}', '${uuid(41)}', '${ids.student}', 2.00, 'pending');`);
    await db.exec(migration);
    await db.exec(freezeMigration);
    await db.exec(hardeningMigration);
    const linked = () => rows(db, `
      SELECT o.legacy_fine_id::text AS fine, o.source_id::text AS source_id,
             o.loan_id::text AS loan_id, l.id::text AS found_loan_id
      FROM public.library_fine_obligations o
      LEFT JOIN public.library_loans l ON l.tenant_id = o.tenant_id AND l.id = o.source_id
      ORDER BY o.legacy_fine_id`);
    // Before the repair the open-borrowing fine points at no loan.
    const before = (await linked()).find((r) => r.fine === uuid(11));
    assert.equal(before.found_loan_id, null);

    await db.exec(legacyFineLoanLinkMigration);
    await db.exec(legacyFineLoanLinkMigration); // re-runnable
    const after = await linked();
    const loanOf = async (borrowing) => (await rows(db,
      `SELECT id::text FROM public.library_loans WHERE legacy_borrowing_id = '${borrowing}'`))[0].id;
    const open = after.find((r) => r.fine === uuid(11));
    assert.equal(open.source_id, await loanOf(uuid(1)));
    assert.equal(open.loan_id, open.source_id);
    assert.equal(open.found_loan_id, open.source_id);
    const ugx = after.find((r) => r.fine === uuid(12));
    assert.equal(ugx.source_id, await loanOf(uuid(3)));
    assert.equal(ugx.loan_id, ugx.source_id);
    // A returned borrowing never became a loan: the legacy link stays explicit.
    const returned = after.find((r) => r.fine === uuid(42));
    assert.equal(returned.source_id, uuid(41));
    assert.equal(returned.loan_id, null);
    assert.equal(returned.found_loan_id, null);
    // The frozen financial facts did not move.
    assert.deepEqual(
      await rows(db, `SELECT amount_minor FROM public.library_fine_obligations WHERE legacy_fine_id = '${uuid(11)}'`),
      [{ amount_minor: 1250 }],
    );
  } finally {
    await db.close();
  }
});

test('R23 follow-up: browser roles cannot read the legacy library tables, and the migration re-applies', async () => {
  const db = await baseSchema();
  try {
    await seedLegacy(db);
    const tables = ['library_books', 'library_borrowings', 'library_fines', 'library_reservations'];
    for (const table of tables) {
      await db.exec(`
        ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;
        CREATE POLICY "${table}_select_tenant" ON public.${table} FOR SELECT USING (true);`);
    }
    await db.exec(migration);
    await db.exec(selectClosedMigration);
    await db.exec(selectClosedMigration);
    for (const table of tables) {
      const state = (await rows(db, `
        SELECT c.relrowsecurity,
          (SELECT count(*)::int FROM pg_policy p WHERE p.polrelid = c.oid) AS policies,
          has_table_privilege('authenticated', c.oid, 'SELECT') AS auth_select,
          has_table_privilege('anon', c.oid, 'SELECT') AS anon_select,
          has_table_privilege('service_role', c.oid, 'SELECT') AS service_select
        FROM pg_class c WHERE c.oid = 'public.${table}'::regclass`))[0];
      assert.deepEqual(
        state,
        { relrowsecurity: true, policies: 0, auth_select: false, anon_select: false, service_select: true },
        table,
      );
    }
  } finally {
    await db.close();
  }
});

test('R23 follow-up: no tenant-only SELECT policy on a legacy library table survives the migration ledger', async () => {
  const legacy = ['library_books', 'library_borrowings', 'library_fines', 'library_reservations'];
  const files = (await readdir(join(here, '..'))).filter((f) => f.endsWith('.sql')).sort();
  const live = new Map();
  const policy =
    /\b(CREATE|DROP)\s+POLICY\s+(?:IF\s+EXISTS\s+)?"?([A-Za-z0-9_ ]+?)"?\s+ON\s+(?:public\.)?(\w+)([^;]*);/gi;
  for (const file of files) {
    const text = (await readFile(join(here, '..', file), 'utf8'))
      .split('\n').filter((l) => !l.trimStart().startsWith('--')).join('\n');
    for (const [, verb, name, table, rest] of text.matchAll(policy)) {
      if (!legacy.includes(table)) continue;
      const key = `${table}:${name}`;
      if (verb.toUpperCase() === 'DROP') live.delete(key);
      else live.set(key, /FOR\s+(SELECT|ALL)\b/i.test(rest) || !/FOR\s+/i.test(rest));
    }
  }
  const reads = [...live].filter(([, readable]) => readable).map(([key]) => key);
  assert.deepEqual(reads, [], 'a legacy library table kept a policy that lets a browser role read it');
  assert.ok(files.includes('20261027000700_library_legacy_select_closed.sql'));
});

test('R37 shared_resources: the two school columns are reconciled and can no longer disagree or be set on one column only', async () => {
  const db = await baseSchema();
  try {
    await seedLegacy(db);
    await db.exec(`
      INSERT INTO public.shared_resources (id, tenant_id, school_id, organization_id, title) VALUES
        ('${uuid(51)}', '${ids.tenantKes}', '${ids.schoolA}', NULL, 'legacy school_id only'),
        ('${uuid(52)}', '${ids.tenantKes}', NULL, '${ids.schoolB}', 'organization_id only'),
        ('${uuid(53)}', '${ids.tenantKes}', NULL, NULL, 'tenant-wide');`);
    await db.exec(migration);
    await db.exec(r37Migration);
    await db.exec(r37Migration); // re-runnable
    assert.deepEqual(
      await rows(db, `SELECT id::text, school_id::text AS s, organization_id::text AS o FROM public.shared_resources ORDER BY id`),
      [
        { id: uuid(51), s: ids.schoolA, o: ids.schoolA },
        { id: uuid(52), s: ids.schoolB, o: ids.schoolB },
        { id: uuid(53), s: null, o: null },
      ],
    );
    assert.equal(
      await code(db, `INSERT INTO public.shared_resources (tenant_id, school_id, title) VALUES ('${ids.tenantKes}', '${ids.schoolA}', 'x')`),
      '23514',
    );
    assert.equal(
      await code(db, `INSERT INTO public.shared_resources (tenant_id, school_id, organization_id, title) VALUES ('${ids.tenantKes}', '${ids.schoolA}', '${ids.schoolB}', 'x')`),
      '23514',
    );
  } finally {
    await db.close();
  }
});

test('R37 library_intents: service_role may settle an intent but cannot rewrite its identity, even as the table owner', async () => {
  const db = await migrated();
  try {
    await db.exec(r37Migration);
    const key = `tenant_id = '${ids.tenantKes}' AND intent_id = '${uuid(61)}'`;
    await db.exec(`
      INSERT INTO public.library_intents (tenant_id, organization_id, intent_id, operation, actor_id, digest)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', '${uuid(61)}', 'LOAN', '${ids.user}', '${'a'.repeat(64)}')`);
    await db.exec(`SET ROLE service_role`);
    assert.equal(
      await code(db, `UPDATE public.library_intents SET outcome = 'OK', reason = NULL, updated_at = now() WHERE ${key}`),
      null,
    );
    for (const column of ['operation', 'actor_id', 'digest']) {
      const value = column === 'digest' ? `'${'b'.repeat(64)}'` : column === 'actor_id' ? `'${ids.user2}'` : `'RETURN'`;
      assert.notEqual(
        await code(db, `UPDATE public.library_intents SET ${column} = ${value} WHERE ${key}`),
        null,
        column,
      );
    }
    await db.exec(`RESET ROLE`);
    // The trigger holds for a role that does hold the table privilege.
    assert.equal(
      await code(db, `UPDATE public.library_intents SET digest = '${'c'.repeat(64)}' WHERE ${key}`),
      '23514',
    );
  } finally {
    await db.close();
  }
});

test('R37 legacy holds always carry their school, including an insert that omits it', async () => {
  const db = await migrated();
  try {
    await db.exec(r37Migration);
    await db.exec(`
      INSERT INTO public.library_reservations (id, tenant_id, book_id, student_id, expiry_date)
      VALUES ('${uuid(71)}', '${ids.tenantKes}', '${ids.bookKes}', '${ids.student}', '2026-12-02')`);
    assert.deepEqual(
      await rows(db, `SELECT organization_id::text FROM public.library_reservations WHERE id = '${uuid(71)}'`),
      [{ organization_id: ids.schoolA }],
    );
    // A title in another tenant resolves no school: the hold is refused, not stored unscoped.
    assert.equal(
      await code(db, `INSERT INTO public.library_reservations (tenant_id, book_id, student_id, expiry_date) VALUES ('${ids.tenantUgx}', '${ids.bookKes}', '${ids.student}', '2026-12-02')`),
      '23514',
    );
  } finally {
    await db.close();
  }
});

test('R37 cutover delta backfill closes returned loans, opens loans lent in the legacy window, quarantines the rest and is idempotent', async () => {
  const db = await migrated();
  try {
    await db.exec(r37Migration);
    // After the one-shot backfill: three generated copies (one ON_LOAN for borrowing 1).
    await db.exec(`
      UPDATE public.library_borrowings SET returned_date = '2026-04-20' WHERE id = '${uuid(1)}';
      INSERT INTO public.library_borrowings
        (id, tenant_id, book_id, borrower_type, borrower_id, borrowed_date, due_date, returned_date, issued_by)
      VALUES
        ('${uuid(81)}', '${ids.tenantKes}', '${ids.bookKes}', 'student', '${ids.student}', '2026-05-01', '2026-05-15', NULL, '${ids.user}'),
        ('${uuid(82)}', '${ids.tenantKes}', '${ids.bookKes}', 'staff', '${ids.user2}', '2026-05-02', '2026-05-16', NULL, '${ids.user}'),
        ('${uuid(83)}', '${ids.tenantKes}', '${ids.bookKes}', 'student', '${ids.student}', '2026-05-03', '2026-05-17', NULL, '${ids.user}'),
        ('${uuid(84)}', '${ids.tenantKes}', '${ids.bookKes}', 'student', '${ids.student}', '2026-05-04', '2026-05-18', NULL, '${ids.user}');`);
    const first = (await rows(db, `SELECT * FROM public.library_cutover_delta_backfill('${ids.tenantKes}')`))[0];
    // borrowing 1 returned -> its loan closes and frees a copy; 81, 82 and 83 take the three free copies; 84 has none.
    assert.deepEqual(first, { loans_closed: 1, loans_opened: 3, quarantined: 1 });
    assert.deepEqual(
      await rows(db, `SELECT legacy_borrowing_id::text AS id, returned_at IS NULL AS open FROM public.library_loans WHERE tenant_id = '${ids.tenantKes}' ORDER BY 1`),
      [
        { id: uuid(1), open: false },
        { id: uuid(81), open: true },
        { id: uuid(82), open: true },
        { id: uuid(83), open: true },
      ],
    );
    assert.deepEqual(
      (await rows(db, `SELECT custody_state FROM public.library_copies WHERE title_id = '${ids.bookKes}' ORDER BY copy_identifier`)).map((c) => c.custody_state).sort(),
      ['ON_LOAN', 'ON_LOAN', 'ON_LOAN'],
    );
    assert.deepEqual(
      await rows(db, `SELECT reason FROM public.library_backfill_quarantine WHERE source_id = '${uuid(84)}'`),
      [{ reason: 'no_available_copy' }],
    );
    const second = (await rows(db, `SELECT * FROM public.library_cutover_delta_backfill('${ids.tenantKes}')`))[0];
    assert.deepEqual(second, { loans_closed: 0, loans_opened: 0, quarantined: 0 });
    // Only the service role may run it.
    assert.equal(
      (await rows(db, `SELECT has_function_privilege('authenticated', 'public.library_cutover_delta_backfill(uuid)', 'EXECUTE') AS a, has_function_privilege('service_role', 'public.library_cutover_delta_backfill(uuid)', 'EXECUTE') AS s`))[0].a,
      false,
    );
  } finally {
    await db.close();
  }
});

const SYSTEM_ACTOR = '00000000-0000-0000-0000-000000000000';
const delta = async (db, tenant = ids.tenantKes) => {
  await db.exec(`SET ROLE service_role`);
  try {
    return (await rows(db, `SELECT * FROM public.library_cutover_delta_backfill('${tenant}')`))[0];
  } finally {
    await db.exec(`RESET ROLE`);
  }
};

test('R38 delta backfill covers a book added and a count raised in the legacy window, writes the custody ledger and shows unresolved work', async () => {
  const db = await migrated();
  try {
    await db.exec(r37Migration);
    await db.exec(r38Migration);
    const bookNew = '60000000-0000-4000-8000-0000000000aa';
    await db.exec(`
      UPDATE public.library_borrowings SET returned_date = '2026-04-20' WHERE id = '${uuid(1)}';
      INSERT INTO public.library_books
        (id, tenant_id, organization_id, title, category, total_copies, available_copies, is_active)
      VALUES ('${bookNew}', '${ids.tenantKes}', '${ids.schoolA}', 'Added later', 'fiction', 2, 0, true);
      INSERT INTO public.library_borrowings
        (id, tenant_id, book_id, borrower_type, borrower_id, borrowed_date, due_date, returned_date, issued_by)
      VALUES
        ('${uuid(91)}', '${ids.tenantKes}', '${bookNew}', 'student', '${ids.student}', '2026-05-01', '2026-05-15', NULL, '${ids.user}'),
        ('${uuid(92)}', '${ids.tenantKes}', '${bookNew}', 'staff', '${ids.user2}', '2026-05-02', '2026-05-16', NULL, '${ids.user}'),
        ('${uuid(93)}', '${ids.tenantKes}', '${bookNew}', 'teacher', '${ids.user2}', '2026-05-03', '2026-05-17', NULL, '${ids.user}');`);
    const first = await delta(db);
    // Borrowing 1 closes; the new title gets 3 copies (the open count exceeds total_copies 2):
    // two are placed as loans, the unsupported 'teacher' one is created ON_LOAN with no loan.
    assert.deepEqual(first, { loans_closed: 1, loans_opened: 2, copies_created: 3, unresolved: 1, fines_diverged: 0 });
    assert.deepEqual(
      (await rows(db, `SELECT custody_state, version FROM public.library_copies WHERE title_id = '${bookNew}' ORDER BY copy_identifier`)),
      [
        { custody_state: 'ON_LOAN', version: 1 },
        { custody_state: 'ON_LOAN', version: 2 },
        { custody_state: 'ON_LOAN', version: 2 },
      ],
    );
    assert.deepEqual(
      await rows(db, `SELECT count(*)::int AS n FROM public.library_copies WHERE title_id = '${bookNew}' AND custody_state = 'AVAILABLE'`),
      [{ n: 0 }],
    );
    // The ledger: every change of copy state has a committed transition at the copy's new version.
    assert.deepEqual(
      await rows(db, `
        SELECT t.event, t.from_state, t.to_state, t.expected_version, t.resulting_version
        FROM public.library_custody_transitions t JOIN public.library_copies c ON c.id = t.target_id
        WHERE c.title_id = '${bookNew}' ORDER BY c.copy_identifier, t.resulting_version`),
      [
        { event: 'REGISTER', from_state: null, to_state: 'ON_LOAN', expected_version: null, resulting_version: 1 },
        { event: 'REGISTER', from_state: null, to_state: 'AVAILABLE', expected_version: null, resulting_version: 1 },
        { event: 'LOAN', from_state: 'AVAILABLE', to_state: 'ON_LOAN', expected_version: 1, resulting_version: 2 },
        { event: 'REGISTER', from_state: null, to_state: 'AVAILABLE', expected_version: null, resulting_version: 1 },
        { event: 'LOAN', from_state: 'AVAILABLE', to_state: 'ON_LOAN', expected_version: 1, resulting_version: 2 },
      ],
    );
    // The closed loan records the system actor as returner and a RETURN transition; the lender is not the returner.
    assert.deepEqual(
      await rows(db, `SELECT returned_by::text, return_intent_id IS NOT NULL AS has_intent FROM public.library_loans WHERE legacy_borrowing_id = '${uuid(1)}'`),
      [{ returned_by: SYSTEM_ACTOR, has_intent: true }],
    );
    assert.deepEqual(
      await rows(db, `
        SELECT t.event, t.from_state, t.to_state, t.actor_id::text
        FROM public.library_custody_transitions t JOIN public.library_loans l ON l.id = t.reference_id
        WHERE l.legacy_borrowing_id = '${uuid(1)}' AND t.event = 'RETURN'`),
      [{ event: 'RETURN', from_state: 'ON_LOAN', to_state: 'AVAILABLE', actor_id: SYSTEM_ACTOR }],
    );
    // The legacy fine on the borrowing that had no loan before now names its loan.
    assert.deepEqual(
      await rows(db, `SELECT o.loan_id = o.source_id AND o.loan_id IS NOT NULL AS linked FROM public.library_fine_obligations o WHERE o.legacy_fine_id = '${uuid(11)}'`),
      [{ linked: true }],
    );
    // Idempotent; the unsupported borrowing stays visible as unresolved work.
    assert.deepEqual(await delta(db), { loans_closed: 0, loans_opened: 0, copies_created: 0, unresolved: 1, fines_diverged: 0 });
    assert.deepEqual(
      await rows(db, `SELECT reason FROM public.library_backfill_quarantine WHERE source_id = '${uuid(93)}'`),
      [{ reason: 'borrower_type_unsupported' }],
    );
  } finally {
    await db.close();
  }
});

test('R38 delta backfill promotes a borrowing quarantined earlier once a copy exists, and removes its quarantine row', async () => {
  const db = await migrated();
  try {
    await db.exec(r37Migration);
    await db.exec(r38Migration);
    await db.exec(`
      UPDATE public.library_borrowings SET returned_date = '2026-04-20' WHERE id = '${uuid(1)}';
      INSERT INTO public.library_borrowings
        (id, tenant_id, book_id, borrower_type, borrower_id, borrowed_date, due_date, returned_date, issued_by)
      VALUES
        ('${uuid(81)}', '${ids.tenantKes}', '${ids.bookKes}', 'student', '${ids.student}', '2026-05-01', '2026-05-15', NULL, '${ids.user}'),
        ('${uuid(82)}', '${ids.tenantKes}', '${ids.bookKes}', 'staff', '${ids.user2}', '2026-05-02', '2026-05-16', NULL, '${ids.user}'),
        ('${uuid(83)}', '${ids.tenantKes}', '${ids.bookKes}', 'student', '${ids.student}', '2026-05-03', '2026-05-17', NULL, '${ids.user}'),
        ('${uuid(84)}', '${ids.tenantKes}', '${ids.bookKes}', 'student', '${ids.student}', '2026-05-04', '2026-05-18', NULL, '${ids.user}');
      INSERT INTO public.library_backfill_quarantine (tenant_id, organization_id, source_table, source_id, reason)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', 'library_borrowings', '${uuid(84)}', 'no_available_copy');`);
    // Four open borrowings but three generated copies: a copy is created for the fourth, it is placed,
    // and the stale quarantine row is gone; the re-run cannot show it as unresolved any more.
    const first = await delta(db);
    assert.deepEqual(first, { loans_closed: 1, loans_opened: 4, copies_created: 1, unresolved: 0, fines_diverged: 0 });
    assert.deepEqual(
      await rows(db, `SELECT count(*)::int AS n FROM public.library_backfill_quarantine WHERE source_id = '${uuid(84)}'`),
      [{ n: 0 }],
    );
    assert.deepEqual(await delta(db), { loans_closed: 0, loans_opened: 0, copies_created: 0, unresolved: 0, fines_diverged: 0 });
  } finally {
    await db.close();
  }
});

test('R38 delta backfill reports a legacy fine that moved after the backfill without changing the obligation, and only the service role may run it', async () => {
  const db = await migrated();
  try {
    await db.exec(r37Migration);
    await db.exec(r38Migration);
    await db.exec(`UPDATE public.library_fines SET status = 'waived' WHERE id = '${uuid(11)}'`);
    const result = await delta(db);
    assert.equal(result.fines_diverged, 1);
    assert.deepEqual(
      await rows(db, `SELECT reason FROM public.library_backfill_quarantine WHERE source_table = 'library_fines' AND source_id = '${uuid(11)}'`),
      [{ reason: 'legacy_fine_status_changed' }],
    );
    assert.deepEqual(
      await rows(db, `SELECT state FROM public.library_fine_obligations WHERE legacy_fine_id = '${uuid(11)}'`),
      [{ state: 'ASSESSED' }],
    );
    assert.equal(await code(db, `SELECT * FROM public.library_cutover_delta_backfill('${uuid(999)}')`), '23503');
    for (const role of ['anon', 'authenticated']) {
      await db.exec(`SET ROLE ${role}`);
      assert.notEqual(await code(db, `SELECT * FROM public.library_cutover_delta_backfill('${ids.tenantKes}')`), null, role);
      await db.exec(`RESET ROLE`);
    }
  } finally {
    await db.close();
  }
});

test('R38 shared_resources: disagreeing school columns are equalised, the check is VALID so publishing works, and a school outside the tenant is quarantined and unpublished', async () => {
  const db = await migrated();
  try {
    await db.exec(`
      INSERT INTO public.shared_resources (id, tenant_id, school_id, organization_id, title, is_published) VALUES
        ('${uuid(31)}', '${ids.tenantKes}', '${ids.schoolB}', '${ids.schoolA}', 'disagree', false),
        ('${uuid(32)}', '${ids.tenantKes}', '${ids.schoolUgx}', NULL, 'foreign school', true),
        ('${uuid(33)}', '${ids.tenantKes}', NULL, NULL, 'tenant wide', true);`);
    await db.exec(r37Migration);
    await db.exec(r38Migration);
    assert.deepEqual(
      await rows(db, `SELECT convalidated FROM pg_constraint WHERE conname = 'shared_resources_school_organization_check'`),
      [{ convalidated: true }],
    );
    assert.deepEqual(
      await rows(db, `SELECT title, school_id::text, organization_id::text, is_published FROM public.shared_resources ORDER BY title`),
      [
        { title: 'disagree', school_id: ids.schoolA, organization_id: ids.schoolA, is_published: false },
        { title: 'foreign school', school_id: ids.schoolUgx, organization_id: ids.schoolUgx, is_published: false },
        { title: 'tenant wide', school_id: null, organization_id: null, is_published: true },
      ],
    );
    assert.deepEqual(
      await rows(db, `SELECT reason FROM public.library_backfill_quarantine WHERE source_table = 'shared_resources' ORDER BY reason`),
      [{ reason: `school_id_was:${ids.schoolB}` }, { reason: 'school_outside_tenant' }],
    );
    // The row that used to disagree can be published: its UPDATE meets a VALID check.
    assert.equal(await code(db, `UPDATE public.shared_resources SET is_published = true WHERE id = '${uuid(31)}'`), null);
    assert.equal(await code(db, `UPDATE public.shared_resources SET school_id = '${ids.schoolB}' WHERE id = '${uuid(31)}'`), '23514');
  } finally {
    await db.close();
  }
});

test('R38 legacy holds: the school is part of the shape check, legacy holds are backfilled, and an unresolvable hold aborts the migration', async () => {
  const db = await migrated();
  try {
    await db.exec(`
      INSERT INTO public.library_reservations (id, tenant_id, book_id, student_id, expiry_date)
      VALUES ('${uuid(41)}', '${ids.tenantKes}', '${ids.bookKes}', '${ids.student}', '2026-12-02');`);
    await db.exec(r37Migration);
    await db.exec(r38Migration);
    await db.exec(legacyHoldSchoolMigration); // re-runnable, validated repair
    assert.deepEqual(
      await rows(db, `SELECT convalidated FROM pg_constraint WHERE conname = 'library_reservations_shape_check'`),
      [{ convalidated: true }],
    );
    assert.deepEqual(
      await rows(db, `SELECT organization_id::text FROM public.library_reservations WHERE id = '${uuid(41)}'`),
      [{ organization_id: ids.schoolA }],
    );
    assert.equal(
      await code(db, `INSERT INTO public.library_reservations (tenant_id, book_id, student_id, expiry_date) VALUES ('${ids.tenantUgx}', '${ids.bookKes}', '${ids.student}', '2026-12-02')`),
      '23514',
    );
  } finally {
    await db.close();
  }
  const orphan = await migrated();
  try {
    await orphan.exec(`
      INSERT INTO public.library_reservations (id, tenant_id, book_id, student_id, expiry_date)
      VALUES ('${uuid(42)}', '${ids.tenantUgx}', '${ids.bookKes}', '${ids.student}', '2026-12-02');`);
    await orphan.exec(r37Migration);
    const refused = await orphan.exec(r38Migration).then(() => null, (error) => error.code ?? error.message);
    assert.equal(refused, '23514');
    await orphan.exec('ROLLBACK').catch(() => undefined);
    assert.deepEqual(
      await rows(orphan, `SELECT count(*)::int AS n FROM pg_proc WHERE proname = 'reject_library_reservation_dangling_target'`),
      [{ n: 0 }],
    );
  } finally {
    await orphan.close();
  }
});

test('R38 polymorphic references: obligations and holds must name a real, same-scope source and target', async () => {
  const db = await migrated();
  try {
    await db.exec(r37Migration);
    await db.exec(r38Migration);
    const { copy } = await fixture(db);
    const loan = (await rows(db, `
      INSERT INTO public.library_loans (tenant_id, organization_id, copy_id, borrower_type, borrower_id, due_on, loaned_by, intent_id)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', '${copy}', 'student', '${ids.student}', '2026-12-01', '${ids.user}', '${uuid(51)}') RETURNING id::text`))[0].id;
    const obligation = (source_kind, source_id, loan_id, borrower, intent) => `
      INSERT INTO public.library_fine_obligations
        (tenant_id, organization_id, source_kind, source_id, loan_id, borrower_type, borrower_id, amount_minor, currency, policy_version, ledger_ref, assessed_by, intent_id)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', '${source_kind}', '${source_id}', ${loan_id ? `'${loan_id}'` : 'NULL'}, 'student', '${borrower}', 500, 'KES', 'p1', 'ref-${intent}', '${ids.user}', '${uuid(intent)}')`;
    // A loan source must equal its loan_id (shape), name the loan's own borrower, and a loss must exist.
    assert.equal(await code(db, obligation('LOAN', uuid(60), loan, ids.student, 61)), '23514');
    assert.equal(await code(db, obligation('LOAN', loan, loan, ids.user2, 62)), '23514');
    assert.equal(await code(db, obligation('LOSS', uuid(63), null, ids.student, 63)), '23503');
    assert.equal(await code(db, obligation('LOAN', loan, loan, ids.student, 64)), null);
    // A hold names a copy of its own tenant and school.
    const hold = (target) => `
      INSERT INTO public.library_reservations
        (tenant_id, organization_id, target_kind, target_id, intent_id, student_id, status, expiry_date)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', 'COPY', '${target}', gen_random_uuid(), '${ids.student}', 'active', '2026-12-02')`;
    assert.equal(await code(db, hold(uuid(70))), '23503');
    assert.equal(await code(db, hold(copy)), null);
  } finally {
    await db.close();
  }
});

async function migratedR43() {
  const db = await migrated();
  await db.exec(r37Migration);
  await db.exec(r38Migration);
  await db.exec(r43Migration);
  return db;
}

test('R43 a fine relink or borrower change is checked against the loan, and the cutover relink skips a fine of another borrower', async () => {
  const db = await migratedR43();
  try {
    const { copy } = await fixture(db);
    const loan = (await rows(db, `
      INSERT INTO public.library_loans (tenant_id, organization_id, copy_id, borrower_type, borrower_id, due_on, loaned_by, intent_id)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', '${copy}', 'student', '${ids.student}', '2026-12-01', '${ids.user}', '${uuid(701)}') RETURNING id::text`))[0].id;
    // A legacy-shaped fine (no loan yet) is relinked by an UPDATE: the borrower must be the loan's.
    const legacy = (borrower, n) => `
      INSERT INTO public.library_fine_obligations
        (tenant_id, organization_id, source_kind, source_id, loan_id, legacy_fine_id, borrower_type, borrower_id, amount_minor, currency, policy_version, ledger_ref, assessed_by, intent_id)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', 'LOAN', '${uuid(710 + n)}', NULL, '${uuid(715 + n)}', 'student', '${borrower}', 500, 'KES', 'p1', 'ref-${n}', '${ids.user}', '${uuid(720 + n)}')
      RETURNING id::text`;
    await db.exec(`INSERT INTO public.library_borrowings (id, tenant_id, book_id, borrower_type, borrower_id, borrowed_date, due_date, issued_by)
      VALUES ('${uuid(711)}', '${ids.tenantKes}', '${ids.bookKes}', 'student', '${ids.user2}', '2026-05-01', '2026-05-15', '${ids.user}'),
             ('${uuid(712)}', '${ids.tenantKes}', '${ids.bookKes}', 'student', '${ids.student}', '2026-05-01', '2026-05-15', '${ids.user}')`);
    const wrong = (await rows(db, legacy(ids.user2, 1)))[0].id;
    const right = (await rows(db, legacy(ids.student, 2)))[0].id;
    assert.equal(
      await code(db, `UPDATE public.library_fine_obligations SET loan_id = '${loan}', source_id = '${loan}' WHERE id = '${wrong}'`),
      '23514',
    );
    assert.equal(
      await code(db, `UPDATE public.library_fine_obligations SET loan_id = '${loan}', source_id = '${loan}' WHERE id = '${right}'`),
      null,
    );
    // A state-only update does not re-run the relink check.
    assert.equal(await code(db, `UPDATE public.library_fine_obligations SET state = 'DISPUTED' WHERE id = '${wrong}'`), null);
    // The cutover opens a loan for an open legacy borrowing and relinks only a
    // fine whose borrower IS that loan's borrower; the other is left unlinked.
    const bookNew = '60000000-0000-4000-8000-0000000000bb';
    await db.exec(`
      INSERT INTO public.library_books
        (id, tenant_id, organization_id, title, category, total_copies, available_copies, is_active)
      VALUES ('${bookNew}', '${ids.tenantKes}', '${ids.schoolA}', 'Cutover', 'fiction', 2, 0, true);
      INSERT INTO public.library_borrowings
        (id, tenant_id, book_id, borrower_type, borrower_id, borrowed_date, due_date, issued_by)
      VALUES ('${uuid(780)}', '${ids.tenantKes}', '${bookNew}', 'student', '${ids.student}', '2026-05-01', '2026-05-15', '${ids.user}'),
             ('${uuid(781)}', '${ids.tenantKes}', '${bookNew}', 'student', '${ids.student}', '2026-05-02', '2026-05-16', '${ids.user}');`);
    const fineFor = (borrowing, borrower, n) => `
      INSERT INTO public.library_fine_obligations
        (tenant_id, organization_id, source_kind, source_id, loan_id, legacy_fine_id, borrower_type, borrower_id, amount_minor, currency, policy_version, ledger_ref, assessed_by, intent_id)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', 'LOAN', '${borrowing}', NULL, '${uuid(790 + n)}', 'student', '${borrower}', 500, 'KES', 'p1', 'cut-${n}', '${ids.user}', '${uuid(795 + n)}')
      RETURNING id::text`;
    const same = (await rows(db, fineFor(uuid(780), ids.student, 0)))[0].id;
    const other = (await rows(db, fineFor(uuid(781), ids.user2, 1)))[0].id;
    await db.query(`SELECT * FROM public.library_cutover_delta_backfill('${ids.tenantKes}')`);
    assert.deepEqual(
      await rows(db, `SELECT id::text, loan_id IS NOT NULL AS linked FROM public.library_fine_obligations WHERE id IN ('${same}', '${other}') ORDER BY id = '${other}'`),
      [{ id: same, linked: true }, { id: other, linked: false }],
    );
  } finally {
    await db.close();
  }
});

test('R43 an appeal disputes its obligation\'s own amount and currency', async () => {
  const db = await migratedR43();
  try {
    await db.exec(`INSERT INTO public.library_borrowings (id, tenant_id, book_id, borrower_type, borrower_id, borrowed_date, due_date, issued_by)
      VALUES ('${uuid(730)}', '${ids.tenantKes}', '${ids.bookKes}', 'student', '${ids.student}', '2026-05-01', '2026-05-15', '${ids.user}')`);
    const fineId = (await rows(db, `
      INSERT INTO public.library_fine_obligations
        (tenant_id, organization_id, source_kind, source_id, loan_id, legacy_fine_id, borrower_type, borrower_id, amount_minor, currency, policy_version, ledger_ref, assessed_by, intent_id)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', 'LOAN', '${uuid(730)}', NULL, '${uuid(732)}', 'student', '${ids.student}', 3000, 'KES', 'p1', 'ref-730', '${ids.user}', '${uuid(731)}')
      RETURNING id::text`))[0].id;
    const appeal = (amount, currency, n) => `INSERT INTO public.library_fine_appeals
      (tenant_id, organization_id, fine_id, filed_by, reasoning, disputed_amount_minor, currency, filed_intent_id)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', '${fineId}', '${ids.student}', 'r', ${amount}, '${currency}', '${uuid(740 + n)}')`;
    assert.equal(await code(db, appeal(1, 'KES', 1)), '23514');
    assert.equal(await code(db, appeal(3000, 'UGX', 2)), '23514');
    assert.equal(await code(db, appeal(3000, 'KES', 3)), null);
    assert.equal(
      await code(db, `UPDATE public.library_fine_appeals SET disputed_amount_minor = 1 WHERE filed_intent_id = '${uuid(743)}'`),
      '23514',
    );
  } finally {
    await db.close();
  }
});

test('R43 custody ledger rows name a real same-scope target and reference, and an orphan commit is refused at commit time', async () => {
  const db = await migratedR43();
  try {
    const { copy } = await fixture(db);
    const loan = (await rows(db, `
      INSERT INTO public.library_loans (tenant_id, organization_id, copy_id, borrower_type, borrower_id, due_on, loaned_by, intent_id)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', '${copy}', 'student', '${ids.student}', '2026-12-01', '${ids.user}', '${uuid(750)}') RETURNING id::text`))[0].id;
    const move = (n, target, kind, ref, org = ids.schoolA) => `INSERT INTO public.library_custody_transitions
      (tenant_id, organization_id, target_kind, target_id, event, from_state, to_state, resulting_version, intent_id, actor_id, reference_kind, reference_id)
      VALUES ('${ids.tenantKes}', '${org}', 'COPY', '${target}', 'LOAN', 'AVAILABLE', 'ON_LOAN', ${n}, '${uuid(760 + n)}', '${ids.user}',
        ${kind ? `'${kind}'` : 'NULL'}, ${ref ? `'${ref}'` : 'NULL'})`;
    assert.equal(await code(db, move(2, copy, 'LOAN', loan)), null);
    assert.equal(await code(db, move(3, uuid(751), 'LOAN', loan)), '23503'); // dangling target
    assert.equal(await code(db, move(4, copy, 'LOAN', uuid(752))), '23503'); // dangling reference
    assert.equal(await code(db, move(5, copy, 'LOAN', loan, ids.schoolB)), '23503'); // other school
    assert.equal(await code(db, move(6, copy, 'FINE', loan)), '23514'); // closed reference kinds
    assert.equal(await code(db, move(7, copy, null, loan)), '23514'); // an id travels with its kind
    // A ledger row may be written before its target inside one transaction.
    await db.exec('BEGIN');
    await db.exec(move(8, uuid(753), null, null));
    await db.exec(`INSERT INTO public.library_copies (id, tenant_id, organization_id, title_id, copy_identifier)
      SELECT '${uuid(753)}', tenant_id, organization_id, title_id, 'FX-LATE' FROM public.library_copies WHERE id = '${copy}'`);
    await db.exec('COMMIT');
  } finally {
    await db.close();
  }
});

test('R43 a loan names an existing reservation and a loss version supersedes an earlier version of its own loss', async () => {
  const db = await migratedR43();
  try {
    const { copy } = await fixture(db);
    const loan = (reservation, n) => `INSERT INTO public.library_loans
      (tenant_id, organization_id, copy_id, borrower_type, borrower_id, due_on, loaned_by, intent_id, reservation_id)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', '${copy}', 'student', '${ids.student}', '2026-12-01', '${ids.user}', '${uuid(770 + n)}', ${reservation ? `'${reservation}'` : 'NULL'})`;
    assert.equal(await code(db, loan(uuid(779), 1)), '23503');
    assert.equal(await code(db, loan(null, 2)), null);
    const lossOf = async () => (await rows(db, `
      INSERT INTO public.library_losses (tenant_id, organization_id, copy_id)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', '${copy}') RETURNING id::text`))[0].id;
    const a = await lossOf();
    const b = await lossOf();
    const version = (loss, v, supersedes, n, extra = '') => `INSERT INTO public.library_loss_versions
      (tenant_id, organization_id, loss_id, version, kind, notes, recorded_by, ${extra ? 'reviewed_by, review_decision, ' : ''}supersedes_version, custody_evidence, intent_id)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', '${loss}', ${v}, 'LOST', 'n', '${ids.user}', ${extra ? `${extra}, ` : ''}${supersedes}, '{}'::jsonb, '${uuid(790 + n)}')`;
    assert.equal(await code(db, version(a, 1, 'NULL', 1)), null);
    assert.equal(await code(db, version(b, 1, 'NULL', 2)), null);
    // Version 2 of loss b supersedes version 1 of b - which exists.
    assert.equal(await code(db, version(b, 2, 1, 3, `'${ids.user2}', 'CONFIRM'`)), null);
    // Version 3 of loss a supersedes version 2, which does not exist for a.
    assert.equal(await code(db, version(a, 3, 2, 4, `'${ids.user2}', 'CONFIRM'`)), '23503');
  } finally {
    await db.close();
  }
});

async function migratedBeforeR43() {
  const db = await migrated();
  await db.exec(r37Migration);
  await db.exec(r38Migration);
  return db;
}

test('R44 the r38 school reconciliation records the school_id it overwrites', async () => {
  const db = await migrated();
  try {
    await db.exec(`
      INSERT INTO public.shared_resources (id, tenant_id, school_id, organization_id, title) VALUES
        ('${uuid(51)}', '${ids.tenantKes}', '${ids.schoolB}', '${ids.schoolA}', 'overwritten'),
        ('${uuid(52)}', '${ids.tenantKes}', '${ids.schoolA}', '${ids.schoolA}', 'agrees'),
        ('${uuid(53)}', '${ids.tenantKes}', '${ids.schoolA}', NULL, 'org only null');`);
    await db.exec(r37Migration);
    await db.exec(r38Migration);
    assert.deepEqual(
      await rows(db, `SELECT source_id::text, reason FROM public.library_backfill_quarantine WHERE source_table = 'shared_resources'`),
      [{ source_id: uuid(51), reason: `school_id_was:${ids.schoolB}` }],
    );
  } finally {
    await db.close();
  }
});

test('R44 a loan names a reservation of its own tenant and school; a stored out-of-scope loan is quarantined and the key stays NOT VALID', async () => {
  const db = await migratedBeforeR43();
  try {
    const { copy } = await fixture(db);
    const titleB = (await rows(db, `
      INSERT INTO public.library_titles (tenant_id, organization_id, title, category)
      VALUES ('${ids.tenantKes}', '${ids.schoolB}', 'B', 'fiction') RETURNING id::text`))[0].id;
    const copyB = (await rows(db, `
      INSERT INTO public.library_copies (tenant_id, organization_id, title_id, copy_identifier)
      VALUES ('${ids.tenantKes}', '${ids.schoolB}', '${titleB}', 'FX-B') RETURNING id::text`))[0].id;
    const hold = (school, target, n) => `
      INSERT INTO public.library_reservations
        (id, tenant_id, organization_id, target_kind, target_id, intent_id, student_id, status, expiry_date)
      VALUES ('${uuid(n)}', '${ids.tenantKes}', '${school}', 'COPY', '${target}', '${uuid(n + 1)}', '${ids.student}', 'active', '2026-12-02')`;
    await db.exec(hold(ids.schoolB, copyB, 800));
    await db.exec(hold(ids.schoolA, copy, 802));
    const loan = (reservation, n) => `INSERT INTO public.library_loans
      (id, tenant_id, organization_id, copy_id, borrower_type, borrower_id, due_on, loaned_by, intent_id, reservation_id)
      VALUES ('${uuid(n)}', '${ids.tenantKes}', '${ids.schoolA}', '${copy}', 'student', '${ids.student}', '2026-12-01', '${ids.user}', '${uuid(n + 1)}', '${reservation}')`;
    // Before r44 the single-column key accepts another school's reservation.
    await db.exec(r43Migration);
    assert.equal(await code(db, loan(uuid(800), 810)), null);
    await db.exec(r44Migration);
    assert.deepEqual(
      await rows(db, `SELECT source_id::text, reason FROM public.library_backfill_quarantine WHERE source_table = 'library_loans'`),
      [{ source_id: uuid(810), reason: 'reservation_outside_scope' }],
    );
    assert.deepEqual(
      await rows(db, `SELECT convalidated FROM pg_constraint WHERE conname = 'library_loans_reservation_scope_fkey'`),
      [{ convalidated: false }],
    );
    assert.deepEqual(
      await rows(db, `SELECT 1 FROM pg_constraint WHERE conname = 'library_loans_reservation_fkey'`),
      [],
    );
    // New writes are checked: another school's reservation is refused, the same school's is accepted.
    await db.exec(`UPDATE public.library_loans SET returned_at = now(), returned_by = '${ids.user}', return_intent_id = '${uuid(819)}' WHERE id = '${uuid(810)}'`);
    assert.equal(await code(db, loan(uuid(800), 820)), '23503');
    assert.equal(await code(db, loan(uuid(802), 830)), null);
  } finally {
    await db.close();
  }
});

test('R44 the scope key is validated when no stored loan breaks it, and r44 is re-runnable', async () => {
  const db = await migratedR43();
  try {
    await db.exec(r44Migration);
    await db.exec(r44Migration);
    assert.deepEqual(
      await rows(db, `SELECT convalidated FROM pg_constraint WHERE conname = 'library_loans_reservation_scope_fkey'`),
      [{ convalidated: true }],
    );
  } finally {
    await db.close();
  }
});

test('R44 appeal and custody rows that pre-date the r43 triggers are quarantined, not rewritten', async () => {
  const db = await migratedBeforeR43();
  try {
    const { copy } = await fixture(db);
    await db.exec(`INSERT INTO public.library_borrowings (id, tenant_id, book_id, borrower_type, borrower_id, borrowed_date, due_date, issued_by)
      VALUES ('${uuid(830)}', '${ids.tenantKes}', '${ids.bookKes}', 'student', '${ids.student}', '2026-05-01', '2026-05-15', '${ids.user}')`);
    const fineId = (await rows(db, `
      INSERT INTO public.library_fine_obligations
        (tenant_id, organization_id, source_kind, source_id, loan_id, legacy_fine_id, borrower_type, borrower_id, amount_minor, currency, policy_version, ledger_ref, assessed_by, intent_id)
      VALUES ('${ids.tenantKes}', '${ids.schoolA}', 'LOAN', '${uuid(830)}', NULL, '${uuid(832)}', 'student', '${ids.student}', 3000, 'KES', 'p1', 'ref-830', '${ids.user}', '${uuid(831)}')
      RETURNING id::text`))[0].id;
    const appeal = (amount, n) => `INSERT INTO public.library_fine_appeals
      (id, tenant_id, organization_id, fine_id, filed_by, reasoning, disputed_amount_minor, currency, filed_intent_id)
      VALUES ('${uuid(840 + n)}', '${ids.tenantKes}', '${ids.schoolA}', '${fineId}', '${ids.student}', 'r', ${amount}, 'KES', '${uuid(850 + n)}')`;
    await db.exec(appeal(1, 0));
    const move = (n, target, ref) => `INSERT INTO public.library_custody_transitions
      (id, tenant_id, organization_id, target_kind, target_id, event, from_state, to_state, resulting_version, intent_id, actor_id, reference_kind, reference_id)
      VALUES ('${uuid(860 + n)}', '${ids.tenantKes}', '${ids.schoolA}', 'COPY', '${target}', 'LOAN', 'AVAILABLE', 'ON_LOAN', ${n}, '${uuid(870 + n)}', '${ids.user}',
        ${ref ? `'LOAN', '${ref}'` : 'NULL, NULL'})`;
    await db.exec(move(1, uuid(880), null)); // dangling target
    await db.exec(move(2, copy, uuid(881))); // dangling reference
    await db.exec(r43Migration);
    await db.exec(r44Migration);
    const quarantined = await rows(db, `
      SELECT source_table, source_id::text, reason FROM public.library_backfill_quarantine
      WHERE source_table IN ('library_fine_appeals', 'library_custody_transitions')
      ORDER BY source_table, reason`);
    assert.deepEqual(quarantined, [
      { source_table: 'library_custody_transitions', source_id: uuid(862), reason: 'custody_reference_missing' },
      { source_table: 'library_custody_transitions', source_id: uuid(861), reason: 'custody_target_missing' },
      { source_table: 'library_fine_appeals', source_id: uuid(840), reason: 'appeal_amount_differs_from_fine' },
    ]);
    // Nothing is rewritten.
    assert.deepEqual(
      await rows(db, `SELECT disputed_amount_minor FROM public.library_fine_appeals WHERE id = '${uuid(840)}'`),
      [{ disputed_amount_minor: 1 }],
    );
  } finally {
    await db.close();
  }
});
