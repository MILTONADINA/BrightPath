// The hosted runbook step 14 driver (deploy/selfhost/practice/first-school-smoke.mjs), tested on its own logic with
// a mocked HTTP layer: no stack, no network, no database.
//   node --test deploy/selfhost/tests/first-school-smoke.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  catalogueMap,
  exitCode,
  line,
  loadCatalogue,
  runSmoke,
  steps,
  summary,
} from '../practice/first-school-smoke.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const DRIVER = join(ROOT, 'deploy', 'selfhost', 'practice', 'first-school-smoke.mjs');
const ORG = '20000000-0000-4000-8000-000000000001';
const IDS = {
  year: '30000000-0000-4000-8000-000000000001',
  draft: '30000000-0000-4000-8000-000000000002',
  calendar: '30000000-0000-4000-8000-000000000003',
  cohortVersion: '30000000-0000-4000-8000-000000000004',
  cohortKey: '30000000-0000-4000-8000-000000000005',
  learner: '30000000-0000-4000-8000-000000000006',
  policyDraft: '30000000-0000-4000-8000-000000000007',
  policy: '30000000-0000-4000-8000-000000000008',
  session: '30000000-0000-4000-8000-000000000009',
  commit: '30000000-0000-4000-8000-00000000000a',
  gradeLevel: '30000000-0000-4000-8000-00000000000b',
  class: '30000000-0000-4000-8000-00000000000c',
  section: '30000000-0000-4000-8000-00000000000d',
  teacherStaff: '30000000-0000-4000-8000-00000000000e',
};
const context = () => ({
  organizationId: ORG,
  date: '2026-12-11',
  year: '2026',
  stamp: 'x1',
  termStart: '2026-01-01',
  termEnd: '2026-12-31',
  levelCode: 'G1',
  schemaVariantId: '30000000-0000-4000-8000-0000000000ff',
  teacherStaffId: IDS.teacherStaff,
});
// Every step catalogued, so the happy path exercises the whole walk.
const allCatalogued = () =>
  catalogueMap(steps().map((s, i) => ({ binding: s.binding, catalogue_operation_id: `op.${i}` })));
const ok = (status, data) => ({ status, json: { success: true, data } });

/** A working first school, as the released routes would answer it. Records every request. */
function workingSchool(overrides = {}) {
  const calls = [];
  const answers = {
    'GET /api/v1/health': () => ok(200, { status: 'ok' }),
    'GET /api/v1/health/detailed': () => ok(200, { status: 'ok' }),
    'GET /api/v1/auth/web-session/status': () =>
      ok(200, { principal: { id: 'p' }, csrfToken: 'never-printed' }),
    'POST /api/v1/academic/years': () => ok(201, { id: IDS.year }),
    'POST /api/v1/academic/grade-levels': () => ok(201, { id: IDS.gradeLevel }),
    'POST /api/v1/academic/level-structures': () => ok(201, { id: 'ls' }),
    'POST /api/v1/classes': () => ok(201, { id: IDS.class, default_section_id: IDS.section }),
    'POST /api/v1/enrollments': () => ok(201, { id: 'enrolment' }),
    'POST /api/v1/academic/calendars': () => ok(201, { id: IDS.draft, status: 'draft' }),
    [`POST /api/v1/academic/calendars/${IDS.draft}/publish`]: () =>
      ok(201, { id: IDS.calendar, status: 'published' }),
    'POST /api/v1/academic/cohorts': () =>
      ok(201, { id: IDS.cohortVersion, cohort_key: IDS.cohortKey }),
    [`POST /api/v1/schools/${ORG}/learner-onboarding`]: (body) =>
      ok(
        200,
        body.mode === 'commit'
          ? { mode: 'commit', learner_id: IDS.learner }
          : { mode: 'validate', outcome: 'VALID' }
      ),
    'POST /api/v1/attendance/policies': () => ok(201, { id: IDS.policyDraft }),
    [`POST /api/v1/attendance/policies/${IDS.policyDraft}/publish`]: () =>
      ok(201, { id: IDS.policy }),
    'POST /api/v1/attendance/configured-sessions': () =>
      ok(201, { id: IDS.session, roster_version: 3 }),
    [`GET /api/v1/attendance/configured-sessions/${IDS.session}/roster?limit=100`]: () =>
      ok(200, { data: [{ learner_id: IDS.learner, status: 'UNMARKED' }], meta: {} }),
    [`POST /api/v1/attendance/configured-sessions/${IDS.session}/commits`]: () =>
      ok(201, { commit_id: IDS.commit, entry_count: 1 }),
    [`GET /api/v1/attendance/configured-sessions/${IDS.session}/commit?limit=100`]: () =>
      ok(200, {
        commit_id: IDS.commit,
        marks: { data: [{ learner_id: IDS.learner, committed_status: 'PRESENT' }], meta: {} },
      }),
    ...overrides,
  };
  const send = async (method, path, body) => {
    calls.push({ method, path, body });
    const answer = answers[`${method} ${path}`];
    if (!answer) throw new Error(`unexpected request ${method} ${path}`);
    return answer(body);
  };
  return { send, calls };
}

const byId = (results) => Object.fromEntries(results.map((r) => [r.id, r]));

test('a working school passes every step, threads each returned id into the next request and exits 0', async () => {
  const { send, calls } = workingSchool();
  const results = await runSmoke({ send, catalogue: allCatalogued(), context: context() });
  assert.deepEqual(
    results.map((r) => r.outcome),
    Array(steps().length).fill('pass')
  );
  assert.equal(exitCode(results), 0);
  const body = (path) => calls.find((c) => c.path === path && c.method === 'POST').body;
  assert.equal(body('/api/v1/academic/calendars').academic_year_id, IDS.year);
  assert.equal(body('/api/v1/academic/cohorts').calendar_version_id, IDS.calendar);
  const commit = calls.filter((c) => c.path === `/api/v1/schools/${ORG}/learner-onboarding`)[1]
    .body;
  assert.equal(commit.mode, 'commit');
  assert.equal(commit.cohort_version_id, IDS.cohortVersion);
  // The class goes in at the school's grade level, with the teacher as its class teacher; the learner is
  // enrolled in its default section; attendance opens on that class (classes is what attendance reads).
  assert.equal(body('/api/v1/classes').grade_level_id, IDS.gradeLevel);
  assert.equal(body('/api/v1/classes').academic_year_id, IDS.year);
  assert.equal(body('/api/v1/classes').class_teacher_id, IDS.teacherStaff);
  assert.equal(body('/api/v1/enrollments').student_id, IDS.learner);
  assert.equal(body('/api/v1/enrollments').class_section_id, IDS.section);
  assert.equal(body('/api/v1/attendance/configured-sessions').cohort_id, IDS.class);
  assert.deepEqual(body(`/api/v1/attendance/configured-sessions/${IDS.session}/commits`), {
    intent_id: body(`/api/v1/attendance/configured-sessions/${IDS.session}/commits`).intent_id,
    base_roster_version: 3,
    policy_version_id: IDS.policy,
    marks: [{ learner_id: IDS.learner, status: 'PRESENT' }],
  });
  // Every write carries its own fresh intent id; none is reused across steps.
  const intents = calls.map((c) => c.body?.intent_id).filter(Boolean);
  assert.equal(new Set(intents).size, intents.length);
});

test('a registered refusal is reported with its status and code, and every step that needed its output is skipped', async () => {
  const { send, calls } = workingSchool({
    'POST /api/v1/academic/cohorts': () => ({
      status: 422,
      json: { error: { code: 'ACADEMIC_COHORT_LEVEL_INVALID' } },
    }),
  });
  const r = byId(await runSmoke({ send, catalogue: allCatalogued(), context: context() }));
  assert.equal(r.S08.outcome, 'refused');
  assert.equal(r.S08.status, 422);
  assert.equal(r.S08.code, 'ACADEMIC_COHORT_LEVEL_INVALID');
  for (const id of ['S09', 'S10', 'S10b', 'S14', 'S15', 'S16'])
    assert.equal(r[id].outcome, 'skipped', id);
  assert.match(r.S09.detail, /cohortVersionId/);
  // Policy steps do not depend on the cohort and still ran.
  assert.equal(r.S12.outcome, 'pass');
  assert.equal(
    calls.some((c) => c.path.includes('learner-onboarding')),
    false
  );
});

test('a 503 with a registered code is a refusal; a 500 or a transport error is a failure', async () => {
  const refusal = workingSchool({
    'GET /api/v1/health/detailed': () => ({
      status: 503,
      json: { error: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' } },
    }),
    'POST /api/v1/attendance/policies': () => ({
      status: 500,
      json: { error: { code: 'INTERNAL' } },
    }),
    'POST /api/v1/academic/level-structures': () => {
      throw new Error('socket hang up');
    },
  });
  const r = byId(
    await runSmoke({ send: refusal.send, catalogue: allCatalogued(), context: context() })
  );
  assert.equal(r.S02.outcome, 'refused');
  assert.equal(r.S02.code, 'RELEASE_AUTHORITY_UNAVAILABLE');
  assert.equal(r.S11.outcome, 'failed');
  assert.equal(r.S05.outcome, 'failed');
  assert.match(r.S05.detail, /transport: socket hang up/);
});

test('the attendance steps go out on the teacher session when one is given, and the rest on the admin session', async () => {
  const admin = workingSchool();
  const teacherCalls = [];
  const teacher = async (method, path, body) => {
    teacherCalls.push(path);
    return admin.send(method, path, body);
  };
  const results = await runSmoke({
    send: admin.send,
    catalogue: allCatalogued(),
    context: context(),
    sendAs: { teacher },
  });
  assert.equal(exitCode(results), 0);
  const r = byId(results);
  for (const id of ['S13', 'S14', 'S15', 'S16']) assert.equal(r[id].actor, 'teacher', id);
  assert.equal(r.S12.actor, undefined);
  assert.equal(teacherCalls.length, 4);
  assert.ok(teacherCalls.every((p) => p.startsWith('/api/v1/attendance/configured-sessions')));
  assert.match(line(r.S13), / as=teacher /);
  // Without a teacher session the same steps fall back to the admin session.
  const alone = byId(
    await runSmoke({ send: workingSchool().send, catalogue: allCatalogued(), context: context() })
  );
  assert.equal(alone.S13.outcome, 'pass');
});

test('a refusal carries its registered sub-codes, never their values, and a supersede id reaches the publish body', async () => {
  const PRIOR = '30000000-0000-4000-8000-0000000000ee';
  const { send, calls } = workingSchool({
    'POST /api/v1/academic/calendars': () => ({
      status: 422,
      json: {
        error: {
          code: 'ACADEMIC_CALENDAR_DRAFT_INVALID',
          details: {
            errors: [
              { code: 'TERM_OUTSIDE_YEAR', value: 'secret-ish' },
              { code: 'TERM_OUTSIDE_YEAR' },
              { code: 'not a code; drop it' },
            ],
          },
        },
      },
    }),
  });
  const r = byId(
    await runSmoke({
      send,
      catalogue: allCatalogued(),
      context: { ...context(), supersedesCalendarId: PRIOR },
    })
  );
  assert.equal(r.S06.outcome, 'refused');
  assert.equal(r.S06.detail, 'TERM_OUTSIDE_YEAR');
  assert.doesNotMatch(line(r.S06), /secret-ish|drop it/);
  const ok2 = workingSchool();
  await runSmoke({
    send: ok2.send,
    catalogue: allCatalogued(),
    context: { ...context(), supersedesCalendarId: PRIOR },
  });
  const publish = ok2.calls.find(
    (c) => c.path.endsWith('/publish') && c.path.includes('calendars')
  );
  assert.equal(publish.body.supersedes_version_id, PRIOR);
  const plain = workingSchool();
  await runSmoke({ send: plain.send, catalogue: allCatalogued(), context: context() });
  const p2 = plain.calls.find((c) => c.path.endsWith('/publish') && c.path.includes('calendars'));
  assert.equal('supersedes_version_id' in p2.body, false);
  assert.ok(calls.length > 0);
});

test('an expected status with the wrong readback fails the step', async () => {
  const { send } = workingSchool({
    [`GET /api/v1/attendance/configured-sessions/${IDS.session}/roster?limit=100`]: () =>
      ok(200, { data: [], meta: {} }),
    [`GET /api/v1/attendance/configured-sessions/${IDS.session}/commit?limit=100`]: () =>
      ok(200, {
        commit_id: IDS.commit,
        marks: { data: [{ learner_id: IDS.learner, committed_status: 'ABSENT' }] },
      }),
  });
  const results = await runSmoke({ send, catalogue: allCatalogued(), context: context() });
  const r = byId(results);
  assert.equal(r.S14.outcome, 'failed');
  assert.match(r.S14.detail, /not on the roster/);
  assert.equal(r.S16.outcome, 'failed');
  assert.match(r.S16.detail, /not read back PRESENT/);
  assert.equal(exitCode(results), 1);

  // A commit that answers 200 but names no learner fails, and nothing downstream runs on a guess.
  const noLearner = workingSchool({
    [`POST /api/v1/schools/${ORG}/learner-onboarding`]: (body) =>
      ok(200, body.mode === 'commit' ? { mode: 'commit' } : { mode: 'validate', outcome: 'VALID' }),
  });
  const n = byId(
    await runSmoke({ send: noLearner.send, catalogue: allCatalogued(), context: context() })
  );
  assert.equal(n.S10.outcome, 'failed');
  assert.match(n.S10.detail, /no learner_id/);
});

test('a step with no catalogue entry is never requested unless --allow-uncatalogued is given', async () => {
  const catalogue = allCatalogued();
  catalogue.delete('POST /api/v1/academic/years');
  const strict = workingSchool();
  const r = byId(await runSmoke({ send: strict.send, catalogue, context: context() }));
  assert.equal(r.S04.outcome, 'refused');
  assert.equal(r.S04.code, 'NOT_CATALOGUED');
  assert.equal(r.S04.op, null);
  assert.equal(
    strict.calls.some((c) => c.path === '/api/v1/academic/years'),
    false
  );
  assert.equal(r.S06.outcome, 'skipped');

  const diagnosis = workingSchool();
  const d = byId(
    await runSmoke({ send: diagnosis.send, catalogue, context: context(), allowUncatalogued: true })
  );
  assert.equal(d.S04.outcome, 'pass');
  assert.match(line(d.S04), /\[uncatalogued\]/);
});

test('an operator-supplied academic year is used, reported as given, and keeps the run from exiting 0', async () => {
  const { send, calls } = workingSchool();
  const results = await runSmoke({
    send,
    catalogue: allCatalogued(),
    context: { ...context(), academicYearId: IDS.year },
  });
  const r = byId(results);
  assert.equal(r.S04.outcome, 'given');
  assert.equal(
    calls.some((c) => c.path === '/api/v1/academic/years'),
    false
  );
  assert.equal(r.S06.outcome, 'pass');
  assert.equal(exitCode(results), 1);
});

test('a missing schema variant leaves the optional level structure step unrun and the first school working', async () => {
  const { send, calls } = workingSchool();
  const results = await runSmoke({
    send,
    catalogue: allCatalogued(),
    context: { ...context(), schemaVariantId: undefined },
  });
  const r = byId(results);
  assert.equal(r.S05.outcome, 'optional');
  assert.match(r.S05.detail, /schemaVariantId/);
  assert.equal(
    calls.some((c) => c.path === '/api/v1/academic/level-structures'),
    false
  );
  assert.equal(exitCode(results), 0);
  assert.match(summary(results), /optional=1 first_school=WORKING$/);
});

test('a level structure switched off in the release is optional; any other refusal of it still blocks', async () => {
  const off = workingSchool({
    'POST /api/v1/academic/level-structures': () => ({
      status: 404,
      json: { error: { code: 'RELEASE.OPERATION.DISABLED' } },
    }),
  });
  const offResults = await runSmoke({
    send: off.send,
    catalogue: allCatalogued(),
    context: context(),
  });
  assert.equal(byId(offResults).S05.outcome, 'optional');
  assert.equal(byId(offResults).S05.code, 'RELEASE.OPERATION.DISABLED');
  assert.equal(exitCode(offResults), 0);
  const bad = workingSchool({
    'POST /api/v1/academic/level-structures': () => ({
      status: 422,
      json: { error: { code: 'LOCALE.VARIANT_UNAVAILABLE' } },
    }),
  });
  const badResults = await runSmoke({
    send: bad.send,
    catalogue: allCatalogued(),
    context: context(),
  });
  assert.equal(byId(badResults).S05.outcome, 'refused');
  assert.equal(exitCode(badResults), 1);
  assert.match(summary(badResults), /first_school=NOT REACHED$/);
});

test('a run that passed only through uncatalogued routes is labelled diagnosis', async () => {
  const { send } = workingSchool();
  const results = await runSmoke({
    send,
    catalogue: new Map(),
    context: context(),
    allowUncatalogued: true,
  });
  assert.equal(exitCode(results), 0);
  assert.match(summary(results), /first_school=WORKING uncatalogued=\d+ \(diagnosis\)$/);
});

test('printed lines carry status and code but never a body, cookie or CSRF value', async () => {
  const { send } = workingSchool({
    'POST /api/v1/academic/cohorts': () => ({
      status: 403,
      json: { error: { code: 'FORBIDDEN' }, csrfToken: 'leak-me' },
    }),
  });
  const out = (await runSmoke({ send, catalogue: allCatalogued(), context: context() }))
    .map(line)
    .join('\n');
  assert.match(
    out,
    /^REFUSED S08 POST \/api\/v1\/academic\/cohorts \[op\.8\] status=403 code=FORBIDDEN cohort publish/m
  );
  assert.doesNotMatch(out, /never-printed|leak-me|Smoke Learner|SMOKE-/);
});

test('the driver holds no service-role, database or bearer path', () => {
  const source = readFileSync(DRIVER, 'utf8');
  for (const forbidden of [
    /service_role/i,
    /SERVICE_ROLE/,
    /postgres(ql)?:\/\//,
    /from 'pg'/,
    /prisma/i,
    /Authorization/,
    /apikey/i,
    /writeFileSync/,
  ]) {
    assert.doesNotMatch(source, forbidden, String(forbidden));
  }
});

test('every step binding is a real backend route in the committed OpenAPI document', () => {
  const openapi = JSON.parse(readFileSync(join(ROOT, 'backend', 'openapi.json'), 'utf8'));
  for (const step of steps()) {
    const [method, path] = step.binding.split(' ');
    const templated = path.replace(/:([A-Za-z]+)/g, '{$1}');
    assert.ok(
      openapi.paths[templated]?.[method.toLowerCase()],
      `${step.id} ${step.binding} is not in backend/openapi.json`
    );
  }
});

test('the catalogue loads from this checkout and names the catalogued steps by their operation ids', async () => {
  // Uses the repo's own loader, which needs the installed typescript package (as gate [71] has).
  const catalogue = await loadCatalogue();
  assert.equal(
    catalogue.get('POST /api/v1/attendance/configured-sessions'),
    'attendance.session.open'
  );
  assert.equal(catalogue.get('POST /api/v1/academic/calendars'), 'academic.calendar.draft');
  assert.ok(catalogue.size >= 100);
});
