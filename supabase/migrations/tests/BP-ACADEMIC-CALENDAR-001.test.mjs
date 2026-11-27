// Run: node --test supabase/migrations/tests/BP-ACADEMIC-CALENDAR-001.test.mjs
// Row BP-ACADEMIC-CALENDAR-001 (FR-003, FR-004; US-31.1): a school calendar is a
// draft until a deliberate, validated publication. Overlapping terms and invalid
// local dates are refused, exactly one calendar per school and year is published,
// superseding preserves history, and a published calendar cannot be edited.
import assert from 'node:assert/strict';
import test, { after } from 'node:test';
import { IDS, closeAllDbs, migrationFile, openDb, rejectionOf } from './fixtures/record-boundaries.mjs';

after(closeAllDbs);

const MIGRATION = () => migrationFile(/^20261110121000_academic_version_boundaries\.sql$/);

async function draftCalendar(db, versionNo = 1, org = IDS.SCHOOL) {
  const { rows } = await db.query(
    `INSERT INTO public.academic_calendar_versions
       (tenant_id, organization_id, academic_year_id, version_no, status, created_by)
     VALUES ($1, $2, $3, $4, 'draft', $5) RETURNING id`,
    [IDS.TENANT, org, IDS.YEAR, versionNo, IDS.ACTOR],
  );
  return rows[0].id;
}

async function addTerm(db, versionId, termNo, label, startsOn, endsOn, org = IDS.SCHOOL) {
  await db.query(
    `INSERT INTO public.academic_calendar_terms
       (tenant_id, organization_id, version_id, term_no, label, starts_on, ends_on)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [IDS.TENANT, org, versionId, termNo, label, startsOn, endsOn],
  );
}

async function publish(db, versionId, org = IDS.SCHOOL) {
  await db.query('SELECT public.academic_calendar_publish($1, $2, $3, $4)', [
    IDS.TENANT,
    org,
    versionId,
    IDS.ACTOR,
  ]);
}

test('BP-ACADEMIC-CALENDAR-001: a calendar is created as a draft; it cannot be inserted as published', async () => {
  const db = await openDb([await MIGRATION()]);
  const message = await rejectionOf(
    db.query(
      `INSERT INTO public.academic_calendar_versions
         (tenant_id, organization_id, academic_year_id, version_no, status, created_by, published_by, published_at)
       VALUES ($1, $2, $3, 1, 'published', $4, $4, now())`,
      [IDS.TENANT, IDS.SCHOOL, IDS.YEAR, IDS.ACTOR],
    ),
  );
  assert.match(message, /academic\.calendar_publish_required/);
});

test('BP-ACADEMIC-CALENDAR-001: overlapping terms are refused in the draft; sequential terms are accepted', async () => {
  const db = await openDb([await MIGRATION()]);
  const draft = await draftCalendar(db);
  await addTerm(db, draft, 1, 'Term 1', '2027-01-11', '2027-04-02');
  await addTerm(db, draft, 2, 'Term 2', '2027-04-19', '2027-07-30');
  const overlap = await rejectionOf(addTerm(db, draft, 3, 'Term X', '2027-04-01', '2027-04-20'));
  assert.match(overlap, /academic\.term_overlap/);
  const { rows } = await db.query(
    'SELECT count(*)::int AS n FROM public.academic_calendar_terms WHERE version_id = $1',
    [draft],
  );
  assert.equal(rows[0].n, 2);
});

test('BP-ACADEMIC-CALENDAR-001: an impossible local date range is refused (end before start)', async () => {
  const db = await openDb([await MIGRATION()]);
  const draft = await draftCalendar(db);
  const message = await rejectionOf(addTerm(db, draft, 1, 'Backwards', '2027-04-02', '2027-01-11'));
  assert.match(message, /academic_calendar_terms_valid_dates/);
});

test('BP-ACADEMIC-CALENDAR-001: publishing without terms is refused and the draft is left intact', async () => {
  const db = await openDb([await MIGRATION()]);
  const draft = await draftCalendar(db);
  assert.match(await rejectionOf(publish(db, draft)), /academic\.calendar_no_terms/);
  const { rows } = await db.query('SELECT status FROM public.academic_calendar_versions WHERE id = $1', [draft]);
  assert.equal(rows[0].status, 'draft');
});

test('BP-ACADEMIC-CALENDAR-001: publication is deliberate; a new publication supersedes the old one and exactly one stays authoritative', async () => {
  const db = await openDb([await MIGRATION()]);
  const first = await draftCalendar(db, 1);
  await addTerm(db, first, 1, 'Term 1', '2027-01-11', '2027-04-02');
  await publish(db, first);
  const second = await draftCalendar(db, 2);
  await addTerm(db, second, 1, 'Term 1 (revised)', '2027-01-18', '2027-04-09');
  await publish(db, second);
  const { rows } = await db.query(
    `SELECT id, status FROM public.academic_calendar_versions
      WHERE tenant_id = $1 AND organization_id = $2 AND academic_year_id = $3 ORDER BY version_no`,
    [IDS.TENANT, IDS.SCHOOL, IDS.YEAR],
  );
  assert.deepEqual(rows.map((row) => row.status), ['superseded', 'published']);
  assert.equal(rows[1].id, second);
});

test('BP-ACADEMIC-CALENDAR-001: a published calendar is immutable; its terms and rows cannot be changed or deleted', async () => {
  const db = await openDb([await MIGRATION()]);
  const draft = await draftCalendar(db);
  await addTerm(db, draft, 1, 'Term 1', '2027-01-11', '2027-04-02');
  await publish(db, draft);
  assert.match(
    await rejectionOf(addTerm(db, draft, 2, 'Late term', '2027-05-01', '2027-06-01')),
    /academic\.calendar_published_immutable/,
  );
  assert.match(
    await rejectionOf(db.query('DELETE FROM public.academic_calendar_versions WHERE id = $1', [draft])),
    /academic\.version_immutable/,
  );
  assert.match(
    await rejectionOf(db.query(`UPDATE public.academic_calendar_terms SET label = 'changed' WHERE version_id = $1`, [draft])),
    /academic\.calendar_published_immutable/,
  );
});

test('BP-ACADEMIC-CALENDAR-001: a second published calendar cannot be created around the first (database-level single authority)', async () => {
  const db = await openDb([await MIGRATION()]);
  const first = await draftCalendar(db, 1);
  await addTerm(db, first, 1, 'Term 1', '2027-01-11', '2027-04-02');
  await publish(db, first);
  const second = await draftCalendar(db, 2);
  await addTerm(db, second, 1, 'Term 1', '2027-01-11', '2027-04-02');
  const message = await rejectionOf(
    db.query(
      `UPDATE public.academic_calendar_versions
          SET status = 'published', published_by = $2, published_at = now()
        WHERE id = $1`,
      [second, IDS.ACTOR],
    ),
  );
  assert.match(message, /uq_academic_calendar_one_published/);
});

test('BP-ACADEMIC-CALENDAR-001: a calendar of a sibling school is not reachable from this school (scope)', async () => {
  const db = await openDb([await MIGRATION()]);
  const sibling = await draftCalendar(db, 1, IDS.SIBLING);
  await addTerm(db, sibling, 1, 'Term 1', '2027-01-11', '2027-04-02', IDS.SIBLING);
  const message = await rejectionOf(
    db.query('SELECT public.academic_calendar_publish($1, $2, $3, $4)', [
      IDS.TENANT,
      IDS.SCHOOL,
      sibling,
      IDS.ACTOR,
    ]),
  );
  assert.match(message, /academic\.calendar_not_found/);
});
