// Run: node --test supabase/migrations/tests/BP-ACADEMIC-COHORT-001.test.mjs
// Row BP-ACADEMIC-COHORT-001 (FR-005; US-31.1): a cohort is created or superseded in
// exactly one published academic period, with a valid level and capacity. A second
// current version cannot coexist with the first, and the superseded version is kept.
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { IDS, closeAllDbs, migrationFile, openDb, rejectionOf } from './fixtures/record-boundaries.mjs';

after(closeAllDbs);

const MIGRATION = () => migrationFile(/^20261110121000_academic_version_boundaries\.sql$/);
const COHORT_KEY = 'c1000000-0000-4000-8000-000000000001';
const OTHER_KEY = 'c1000000-0000-4000-8000-000000000002';

// A published calendar (the academic period) for a school.
async function publishedPeriod(db, org = IDS.SCHOOL) {
  const { rows } = await db.query(
    `INSERT INTO public.academic_calendar_versions
       (tenant_id, organization_id, academic_year_id, version_no, status, created_by)
     VALUES ($1, $2, $3, 1, 'draft', $4) RETURNING id`,
    [IDS.TENANT, org, IDS.YEAR, IDS.ACTOR],
  );
  await db.query(
    `INSERT INTO public.academic_calendar_terms
       (tenant_id, organization_id, version_id, term_no, label, starts_on, ends_on)
     VALUES ($1, $2, $3, 1, 'Term 1', '2027-01-11', '2027-04-02')`,
    [IDS.TENANT, org, rows[0].id],
  );
  await db.query('SELECT public.academic_calendar_publish($1, $2, $3, $4)', [
    IDS.TENANT,
    org,
    rows[0].id,
    IDS.ACTOR,
  ]);
  return rows[0].id;
}

async function insertCohort(db, { calendarId, key = COHORT_KEY, versionNo = 1, status = 'published', level = 'G4', capacity = 35, org = IDS.SCHOOL }) {
  const { rows } = await db.query(
    `INSERT INTO public.academic_cohort_versions
       (tenant_id, organization_id, cohort_key, version_no, calendar_version_id, name, level_code, capacity, status, published_by)
     VALUES ($1, $2, $3, $4, $5, 'Grade 4 North', $6, $7, $8, $9) RETURNING id`,
    [IDS.TENANT, org, key, versionNo, calendarId, level, capacity, status, IDS.ACTOR],
  );
  return rows[0].id;
}

test('BP-ACADEMIC-COHORT-001: a cohort is created in exactly one published academic period', async () => {
  const db = await openDb([await MIGRATION()]);
  const draftPeriod = await db.query(
    `INSERT INTO public.academic_calendar_versions
       (tenant_id, organization_id, academic_year_id, version_no, status, created_by)
     VALUES ($1, $2, $3, 1, 'draft', $4) RETURNING id`,
    [IDS.TENANT, IDS.SCHOOL, IDS.YEAR, IDS.ACTOR],
  );
  const message = await rejectionOf(insertCohort(db, { calendarId: draftPeriod.rows[0].id }));
  assert.match(message, /academic\.cohort_period_not_published/);
});

test('BP-ACADEMIC-COHORT-001: a cohort cannot be created as a draft or with an invalid level or capacity', async () => {
  const db = await openDb([await MIGRATION()]);
  const period = await publishedPeriod(db);
  assert.match(
    await rejectionOf(insertCohort(db, { calendarId: period, status: 'draft' })),
    /academic\.cohort_status_invalid/,
  );
  assert.match(
    await rejectionOf(insertCohort(db, { calendarId: period, capacity: 0 })),
    /academic_cohort_versions_capacity_check/,
  );
  assert.match(
    await rejectionOf(insertCohort(db, { calendarId: period, capacity: 5001 })),
    /academic_cohort_versions_capacity_check/,
  );
  assert.match(
    await rejectionOf(insertCohort(db, { calendarId: period, level: 'G 4 !' })),
    /academic_cohort_versions_level_code_check/,
  );
});

test('BP-ACADEMIC-COHORT-001: a cohort version is superseded, never duplicated as a second current version', async () => {
  const db = await openDb([await MIGRATION()]);
  const period = await publishedPeriod(db);
  const v1 = await insertCohort(db, { calendarId: period, capacity: 35 });
  // A second current version without superseding the first is refused.
  assert.match(
    await rejectionOf(insertCohort(db, { calendarId: period, versionNo: 2, capacity: 30 })),
    /uq_academic_cohort_one_published/,
  );
  // Supersede the first in the same transaction, then the new version is current.
  await db.transaction(async (tx) => {
    await tx.query(`UPDATE public.academic_cohort_versions SET status = 'superseded' WHERE id = $1`, [v1]);
    await insertCohort(tx, { calendarId: period, versionNo: 2, capacity: 30 });
  });
  const { rows } = await db.query(
    `SELECT version_no, status, capacity FROM public.academic_cohort_versions
      WHERE cohort_key = $1 ORDER BY version_no`,
    [COHORT_KEY],
  );
  assert.deepEqual(rows, [
    { version_no: 1, status: 'superseded', capacity: 35 },
    { version_no: 2, status: 'published', capacity: 30 },
  ]);
});

test('BP-ACADEMIC-COHORT-001: a superseded cohort version keeps its history; its values cannot change', async () => {
  const db = await openDb([await MIGRATION()]);
  const period = await publishedPeriod(db);
  const v1 = await insertCohort(db, { calendarId: period, capacity: 35 });
  await db.query(`UPDATE public.academic_cohort_versions SET status = 'superseded' WHERE id = $1`, [v1]);
  assert.match(
    await rejectionOf(db.query(`UPDATE public.academic_cohort_versions SET capacity = 99 WHERE id = $1`, [v1])),
    /academic\.version_immutable/,
  );
  assert.match(
    await rejectionOf(db.query('DELETE FROM public.academic_cohort_versions WHERE id = $1', [v1])),
    /academic\.version_immutable/,
  );
});

test('BP-ACADEMIC-COHORT-001: a cohort cannot be placed in a sibling school’s academic period', async () => {
  const db = await openDb([await MIGRATION()]);
  const siblingPeriod = await publishedPeriod(db, IDS.SIBLING);
  const message = await rejectionOf(insertCohort(db, { calendarId: siblingPeriod, key: OTHER_KEY }));
  assert.match(message, /academic\.cohort_period_not_published|academic_cohort_period_fk/);
});
