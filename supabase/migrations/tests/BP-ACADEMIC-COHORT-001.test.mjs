// Run: node --test supabase/migrations/tests/BP-ACADEMIC-COHORT-001.test.mjs
// Row BP-ACADEMIC-COHORT-001 (FR-005; US-31.1): a cohort is created as a draft in
// exactly one published academic period, becomes the current version only through
// a deliberate publish, and a publish supersedes the prior version (kept, never
// deleted). A second draft or second current version cannot coexist, a draft cannot
// be published into a period that is no longer published, and a published or
// superseded version is immutable.
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { IDS, closeAllDbs, migrationFile, openDb, rejectionOf } from './fixtures/record-boundaries.mjs';

after(closeAllDbs);

const MIGRATIONS = async () => [
  await migrationFile(/^20261110121000_academic_version_boundaries\.sql$/),
  await migrationFile(/^20261110130100_academic_cohort_drafts\.sql$/),
];
const COHORT_KEY = 'c1000000-0000-4000-8000-000000000001';
const OTHER_KEY = 'c1000000-0000-4000-8000-000000000002';

// A calendar version for the school year, published through the guarded function.
async function publishedPeriod(db, org = IDS.SCHOOL, versionNo = 1) {
  const { rows } = await db.query(
    `INSERT INTO public.academic_calendar_versions
       (tenant_id, organization_id, academic_year_id, version_no, status, created_by)
     VALUES ($1, $2, $3, $4, 'draft', $5) RETURNING id`,
    [IDS.TENANT, org, IDS.YEAR, versionNo, IDS.ACTOR],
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

// Inserts a cohort version. A draft carries no publication facts; a published row
// is only ever produced by the publish function, so direct publish inserts fail.
async function insertCohort(
  db,
  { calendarId, key = COHORT_KEY, versionNo = 1, status = 'draft', level = 'G4', capacity = 35, org = IDS.SCHOOL },
) {
  const published = status === 'draft' ? null : IDS.ACTOR;
  const { rows } = await db.query(
    `INSERT INTO public.academic_cohort_versions
       (tenant_id, organization_id, cohort_key, version_no, calendar_version_id, name, level_code, capacity, status, published_by, published_at)
     VALUES ($1, $2, $3, $4, $5, 'Grade 4 North', $6, $7, $8, $9, CASE WHEN $9::uuid IS NULL THEN NULL ELSE now() END)
     RETURNING id`,
    [IDS.TENANT, org, key, versionNo, calendarId, level, capacity, status, published],
  );
  return rows[0].id;
}

async function publishCohort(db, versionId, org = IDS.SCHOOL) {
  await db.query('SELECT public.academic_cohort_publish($1, $2, $3, $4)', [
    IDS.TENANT,
    org,
    versionId,
    IDS.ACTOR,
  ]);
}

async function cohortRows(db) {
  const { rows } = await db.query(
    `SELECT version_no, status, capacity FROM public.academic_cohort_versions
      WHERE cohort_key = $1 ORDER BY version_no`,
    [COHORT_KEY],
  );
  return rows;
}

test('BP-ACADEMIC-COHORT-001: a cohort draft is created only inside one published academic period', async () => {
  const db = await openDb(await MIGRATIONS());
  const draftPeriod = await db.query(
    `INSERT INTO public.academic_calendar_versions
       (tenant_id, organization_id, academic_year_id, version_no, status, created_by)
     VALUES ($1, $2, $3, 1, 'draft', $4) RETURNING id`,
    [IDS.TENANT, IDS.SCHOOL, IDS.YEAR, IDS.ACTOR],
  );
  const message = await rejectionOf(insertCohort(db, { calendarId: draftPeriod.rows[0].id }));
  assert.match(message, /academic\.cohort_period_not_published/);
});

test('BP-ACADEMIC-COHORT-001: a cohort is created as a draft; a published row cannot be inserted directly; level and capacity are checked', async () => {
  const db = await openDb(await MIGRATIONS());
  const period = await publishedPeriod(db);
  assert.match(
    await rejectionOf(insertCohort(db, { calendarId: period, status: 'published' })),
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
  // A valid draft is stored with no publication facts.
  await insertCohort(db, { calendarId: period });
  const { rows } = await db.query(
    `SELECT status, published_by, published_at FROM public.academic_cohort_versions WHERE cohort_key = $1`,
    [COHORT_KEY],
  );
  assert.deepEqual(rows, [{ status: 'draft', published_by: null, published_at: null }]);
});

test('BP-ACADEMIC-COHORT-001: publishing a draft makes it current and supersedes the prior version, which is kept', async () => {
  const db = await openDb(await MIGRATIONS());
  const period = await publishedPeriod(db);
  const v1 = await insertCohort(db, { calendarId: period, capacity: 35 });
  await publishCohort(db, v1);
  // A second draft for the same cohort is one pending supersession, not a second current version.
  const v2 = await insertCohort(db, { calendarId: period, versionNo: 2, capacity: 30 });
  assert.match(
    await rejectionOf(insertCohort(db, { calendarId: period, versionNo: 3, capacity: 28 })),
    /uq_academic_cohort_one_draft/,
  );
  // Until it is published, the first version stays the only current version.
  assert.deepEqual(await cohortRows(db), [
    { version_no: 1, status: 'published', capacity: 35 },
    { version_no: 2, status: 'draft', capacity: 30 },
  ]);
  await publishCohort(db, v2);
  assert.deepEqual(await cohortRows(db), [
    { version_no: 1, status: 'superseded', capacity: 35 },
    { version_no: 2, status: 'published', capacity: 30 },
  ]);
});

test('BP-ACADEMIC-COHORT-001: a second published version without a publish of the first is refused', async () => {
  const db = await openDb(await MIGRATIONS());
  const period = await publishedPeriod(db);
  const v1 = await insertCohort(db, { calendarId: period });
  await publishCohort(db, v1);
  // Forcing a second published row directly is refused by the status rule.
  assert.match(
    await rejectionOf(insertCohort(db, { calendarId: period, versionNo: 2, status: 'published' })),
    /academic\.cohort_status_invalid/,
  );
  // Publishing the already-published version again is a no-op, not a second version.
  await publishCohort(db, v1);
  assert.deepEqual(await cohortRows(db), [{ version_no: 1, status: 'published', capacity: 35 }]);
});

test('BP-ACADEMIC-COHORT-001: a draft cannot be published into a period that is no longer published', async () => {
  const db = await openDb(await MIGRATIONS());
  const period1 = await publishedPeriod(db, IDS.SCHOOL, 1);
  const draft = await insertCohort(db, { calendarId: period1 });
  // Publishing a newer calendar for the same year supersedes period1.
  await publishedPeriod(db, IDS.SCHOOL, 2);
  const message = await rejectionOf(publishCohort(db, draft));
  assert.match(message, /academic\.cohort_period_not_published/);
  assert.deepEqual(await cohortRows(db), [{ version_no: 1, status: 'draft', capacity: 35 }]);
});

test('BP-ACADEMIC-COHORT-001: a superseded cohort version keeps its history; its values cannot change', async () => {
  const db = await openDb(await MIGRATIONS());
  const period = await publishedPeriod(db);
  const v1 = await insertCohort(db, { calendarId: period, capacity: 35 });
  await publishCohort(db, v1);
  const v2 = await insertCohort(db, { calendarId: period, versionNo: 2, capacity: 30 });
  await publishCohort(db, v2);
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
  const db = await openDb(await MIGRATIONS());
  const siblingPeriod = await publishedPeriod(db, IDS.SIBLING);
  const message = await rejectionOf(insertCohort(db, { calendarId: siblingPeriod, key: OTHER_KEY }));
  assert.match(message, /academic\.cohort_period_not_published|academic_cohort_period_fk/);
});
