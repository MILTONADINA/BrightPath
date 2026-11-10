// Run: node --test supabase/migrations/tests/BP-ACADEMIC-ASSIGNMENT-001.test.mjs
// Row BP-ACADEMIC-ASSIGNMENT-001 (FR-001; US-31.1): a staff assignment to one subject
// and cohort is an effective-dated, versioned record. An overlapping assignment of the
// same staff member, subject and cohort is refused, a superseded version keeps its
// history, and a sibling school's staff member cannot be assigned.
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { IDS, closeAllDbs, migrationFile, openDb, rejectionOf } from './fixtures/record-boundaries.mjs';

after(closeAllDbs);

const MIGRATION = () => migrationFile(/^20261110121000_academic_version_boundaries\.sql$/);
const KEY_A = 'd1000000-0000-4000-8000-000000000001';
const KEY_B = 'd1000000-0000-4000-8000-000000000002';
const KEY_C = 'd1000000-0000-4000-8000-000000000003';
const KEY_D = 'd1000000-0000-4000-8000-000000000004';
const COHORT_KEY_2 = 'c1000000-0000-4000-8000-000000000009';

// Published period, then one published cohort version per cohort key.
async function fixtures(db) {
  const { rows } = await db.query(
    `INSERT INTO public.academic_calendar_versions
       (tenant_id, organization_id, academic_year_id, version_no, status, created_by)
     VALUES ($1, $2, $3, 1, 'draft', $4) RETURNING id`,
    [IDS.TENANT, IDS.SCHOOL, IDS.YEAR, IDS.ACTOR],
  );
  await db.query(
    `INSERT INTO public.academic_calendar_terms
       (tenant_id, organization_id, version_id, term_no, label, starts_on, ends_on)
     VALUES ($1, $2, $3, 1, 'Term 1', '2026-09-01', '2027-07-30')`,
    [IDS.TENANT, IDS.SCHOOL, rows[0].id],
  );
  await db.query('SELECT public.academic_calendar_publish($1, $2, $3, $4)', [
    IDS.TENANT,
    IDS.SCHOOL,
    rows[0].id,
    IDS.ACTOR,
  ]);
  const cohortA = await db.query(
    `INSERT INTO public.academic_cohort_versions
       (tenant_id, organization_id, cohort_key, version_no, calendar_version_id, name, level_code, capacity, status, published_by)
     VALUES ($1, $2, 'c1000000-0000-4000-8000-000000000001', 1, $3, 'Grade 4', 'G4', 35, 'published', $4) RETURNING id`,
    [IDS.TENANT, IDS.SCHOOL, rows[0].id, IDS.ACTOR],
  );
  const cohortB = await db.query(
    `INSERT INTO public.academic_cohort_versions
       (tenant_id, organization_id, cohort_key, version_no, calendar_version_id, name, level_code, capacity, status, published_by)
     VALUES ($1, $2, $3, 1, $4, 'Grade 5', 'G5', 30, 'published', $5) RETURNING id`,
    [IDS.TENANT, IDS.SCHOOL, COHORT_KEY_2, rows[0].id, IDS.ACTOR],
  );
  return { cohortA: cohortA.rows[0].id, cohortB: cohortB.rows[0].id };
}

async function assign(db, { key, cohort, subject = 'MATH', from, to = null, staff = IDS.STAFF, org = IDS.SCHOOL }) {
  await db.query(
    `INSERT INTO public.academic_assignment_versions
       (tenant_id, organization_id, assignment_key, version_no, staff_id, cohort_version_id,
        subject_code, effective_from, effective_to, status, published_by)
     VALUES ($1, $2, $3, 1, $4, $5, $6, $7, $8, 'published', $9)`,
    [IDS.TENANT, org, key, staff, cohort, subject, from, to, IDS.ACTOR],
  );
}

test('BP-ACADEMIC-ASSIGNMENT-001: an assignment is created as a published, effective-dated version', async () => {
  const db = await openDb([await MIGRATION()]);
  const { cohortA } = await fixtures(db);
  assert.match(
    await rejectionOf(
      db.query(
        `INSERT INTO public.academic_assignment_versions
           (tenant_id, organization_id, assignment_key, version_no, staff_id, cohort_version_id,
            subject_code, effective_from, status, published_by)
         VALUES ($1, $2, $3, 1, $4, $5, 'MATH', '2026-09-01', 'draft', $6)`,
        [IDS.TENANT, IDS.SCHOOL, KEY_A, IDS.STAFF, cohortA, IDS.ACTOR],
      ),
    ),
    /academic\.assignment_status_invalid/,
  );
  assert.match(
    await rejectionOf(assign(db, { key: KEY_A, cohort: cohortA, from: '2026-12-31', to: '2026-09-01' })),
    /academic_assignment_effective_range/,
  );
});

test('BP-ACADEMIC-ASSIGNMENT-001: an overlapping assignment of one staff member, subject and cohort is refused', async () => {
  const db = await openDb([await MIGRATION()]);
  const { cohortA } = await fixtures(db);
  await assign(db, { key: KEY_A, cohort: cohortA, from: '2026-09-01', to: '2026-12-31' });
  assert.match(
    await rejectionOf(assign(db, { key: KEY_B, cohort: cohortA, from: '2026-11-01', to: null })),
    /academic\.assignment_overlap/,
  );
  // An open-ended assignment that starts later also overlaps the open-ended one.
  await assign(db, { key: KEY_C, cohort: cohortA, from: '2027-01-04' });
  assert.match(
    await rejectionOf(assign(db, { key: KEY_D, cohort: cohortA, from: '2027-06-01' })),
    /academic\.assignment_overlap/,
  );
});

test('BP-ACADEMIC-ASSIGNMENT-001: another subject or another cohort does not overlap the assignment', async () => {
  const db = await openDb([await MIGRATION()]);
  const { cohortA, cohortB } = await fixtures(db);
  await assign(db, { key: KEY_A, cohort: cohortA, from: '2026-09-01', to: '2026-12-31' });
  await assign(db, { key: KEY_B, cohort: cohortA, subject: 'SCIENCE', from: '2026-09-01', to: '2026-12-31' });
  await assign(db, { key: KEY_C, cohort: cohortB, from: '2026-09-01', to: '2026-12-31' });
  const { rows } = await db.query(
    'SELECT count(*)::int AS n FROM public.academic_assignment_versions WHERE status = $1',
    ['published'],
  );
  assert.equal(rows[0].n, 3);
});

test('BP-ACADEMIC-ASSIGNMENT-001: a superseded assignment leaves history and no overlap; a removed teacher gets a dated end', async () => {
  const db = await openDb([await MIGRATION()]);
  const { cohortA } = await fixtures(db);
  await assign(db, { key: KEY_A, cohort: cohortA, from: '2026-09-01' });
  // Ending the open assignment is a supersession (published -> superseded), and the
  // replacement version with a dated end does not overlap the superseded row.
  await db.query(`UPDATE public.academic_assignment_versions SET status = 'superseded' WHERE assignment_key = $1`, [KEY_A]);
  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO public.academic_assignment_versions
         (tenant_id, organization_id, assignment_key, version_no, staff_id, cohort_version_id,
          subject_code, effective_from, effective_to, status, published_by)
       VALUES ($1, $2, $3, 2, $4, $5, 'MATH', '2026-09-01', '2026-11-30', 'published', $6)`,
      [IDS.TENANT, IDS.SCHOOL, KEY_A, IDS.STAFF, cohortA, IDS.ACTOR],
    );
  });
  const { rows } = await db.query(
    `SELECT version_no, status, effective_to::text AS effective_to
       FROM public.academic_assignment_versions WHERE assignment_key = $1 ORDER BY version_no`,
    [KEY_A],
  );
  assert.deepEqual(rows, [
    { version_no: 1, status: 'superseded', effective_to: null },
    { version_no: 2, status: 'published', effective_to: '2026-11-30' },
  ]);
  assert.match(
    await rejectionOf(db.query(`UPDATE public.academic_assignment_versions SET effective_to = '2026-12-31' WHERE version_no = 1`)),
    /academic\.version_immutable/,
  );
});

test('BP-ACADEMIC-ASSIGNMENT-001: a sibling school’s staff member cannot be assigned to this school’s cohort', async () => {
  const db = await openDb([await MIGRATION()]);
  const { cohortA } = await fixtures(db);
  assert.match(
    await rejectionOf(assign(db, { key: KEY_A, cohort: cohortA, from: '2026-09-01', staff: IDS.SIBLING_STAFF })),
    /academic_assignment_staff_fk/,
  );
});
