import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

// BP-REPORT-VIEW-001 (list A row 43), on a whole-chain PGlite replay:
// 20261128200000_report_projection_attendance_daily_version puts version 1 of
// the attendance-daily projection in force (the report service answers 404
// without it), leaves the catalogue closed to client roles, and the catalogue
// keeps refusing a malformed name and a duplicate (projection, version).
const here = dirname(fileURLToPath(import.meta.url));

const run = replayChain(join(here, '..'));
after(async () => (await run).db.close());

test('BP-REPORT-VIEW-001: attendance-daily version 1 is in force after the chain replays', async () => {
  const { db } = await run;
  const { rows } = await db.query(
    `SELECT version, rule_version, effective_from <= now() AS in_force
       FROM public.report_projection_versions WHERE projection = 'attendance-daily'`);
  assert.deepEqual(rows, [{ version: '1', rule_version: 'attendance-daily-r1', in_force: true }]);
});

test('BP-REPORT-VIEW-001: the projection catalogue stays closed to anon and authenticated', async () => {
  const { db } = await run;
  const { rows } = await db.query(
    `SELECT relrowsecurity FROM pg_class WHERE oid = 'public.report_projection_versions'::regclass`);
  assert.equal(rows[0].relrowsecurity, true);
  const grants = await db.query(
    `SELECT grantee, privilege_type FROM information_schema.role_table_grants
      WHERE table_schema = 'public' AND table_name = 'report_projection_versions'
        AND grantee IN ('anon', 'authenticated')`);
  assert.deepEqual(grants.rows, []);
});

test('BP-REPORT-VIEW-001: a duplicate version and a malformed projection name are refused', async () => {
  const { db } = await run;
  await assert.rejects(
    db.query(`INSERT INTO public.report_projection_versions (projection, version, rule_version, effective_from)
              VALUES ('attendance-daily', '1', 'other', now())`),
    (error) => error.code === '23505');
  await assert.rejects(
    db.query(`INSERT INTO public.report_projection_versions (projection, version, rule_version, effective_from)
              VALUES ('Attendance Daily', '1', 'r', now())`),
    (error) => error.code === '23514');
});
