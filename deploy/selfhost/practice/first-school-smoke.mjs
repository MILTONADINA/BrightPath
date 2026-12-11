// PRACTICE STACK ONLY. Hosted runbook step 14: walks one first school through the released HTTP routes as its
// administrator, through the same-origin BFF session (cookie + CSRF). It never uses a service role, never opens a
// database connection and never writes a file. Every request is an ordinary administrator request.
//
// Each step prints one line: pass, refused (HTTP status and registered error code), failed, skipped (a value an
// earlier step should have produced is missing), given (an id the operator supplied instead of a released route)
// or optional (S05 only: not run, or switched off in this release; it does not block a first school).
// The exit code is 0 only when every step passes or is optional.
//
// A step whose route has no entry in the release catalogue of this checkout
// (backend/src/release-catalogue/release-catalogue.entries.ts, read by scripts/check-release-catalogue.mjs, so the
// repo's installed typescript package is needed) is not requested: it is reported refused with
// NOT_CATALOGUED. --allow-uncatalogued requests it anyway, to record what the server answers; the line still says
// "uncatalogued", and such a run is diagnosis, not step 14 evidence.
//
//   node first-school-smoke.mjs --origin https://<practice host>:<port> --ca <ca.pem> --organization <leaf uuid> \
//     (--sessions <sessions.json> --account <name> | --login <file with EMAIL= and PASSWORD=>) \
//     [--date YYYY-MM-DD] [--academic-year <uuid>] [--schema-variant <uuid>] [--level-code G1] \
//     [--teacher-account <name> | --teacher-login <file>] [--teacher-staff <uuid>] \
//     [--term-start YYYY-MM-DD --term-end YYYY-MM-DD] \
//     [--supersedes-calendar <published calendar id>] [--catalogue <entries.ts>] [--allow-uncatalogued]
//
// S13-S16 (session open, roster, commit, read-back) run as the teacher session when one is given: opening a
// session is a teacher capability (BP-ATTENDANCE-SESSION-001), which the school administrator does not hold.
// --sessions (from signin-practice.mjs) is the way in for an account whose role the MFA policy covers; --login
// does a password sign-in only.
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { client, errorCode } from './signin-practice.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_CATALOGUE = join(
  HERE,
  '..',
  '..',
  '..',
  'backend',
  'src',
  'release-catalogue',
  'release-catalogue.entries.ts'
);
const COOKIE = '__Host-bp_session';
const CONFIGURED_SESSION = 'morning';

/** binding ("METHOD /path/:param") -> catalogue_operation_id. */
export const catalogueMap = (entries) =>
  new Map(entries.map((e) => [e.binding, e.catalogue_operation_id]));

/** The catalogue of this checkout, loaded by the repo's own loader (transpiled, evaluated with no runtime import). */
export async function loadCatalogue(entriesPath = DEFAULT_CATALOGUE) {
  const { loadCatalogueEntries } = await import(
    pathToFileURL(join(HERE, '..', '..', '..', 'scripts', 'check-release-catalogue.mjs')).href
  );
  return catalogueMap(loadCatalogueEntries(resolve(entriesPath)));
}

const data = (res) => res.json?.data ?? res.json;
const items = (page) => (Array.isArray(page?.data) ? page.data : Array.isArray(page) ? page : []);

/**
 * The step 14 walk. `needs` names context values an earlier step keeps; `keep` stores what later steps need;
 * `check` returns a reason when an expected status carries the wrong readback.
 */
export function steps() {
  const S = '/api/v1/attendance/configured-sessions';
  return [
    {
      id: 'S01',
      title: 'health',
      binding: 'GET /api/v1/health',
      path: () => '/api/v1/health',
      expect: [200],
    },
    {
      id: 'S02',
      title: 'detailed health',
      binding: 'GET /api/v1/health/detailed',
      path: () => '/api/v1/health/detailed',
      expect: [200],
      check: (d) =>
        d?.status && !['ok', 'healthy', 'up'].includes(String(d.status).toLowerCase())
          ? `status ${d.status}`
          : null,
    },
    {
      id: 'S03',
      title: 'administrator session',
      binding: 'GET /api/v1/auth/web-session/status',
      path: () => '/api/v1/auth/web-session/status',
      expect: [200],
      check: (d) => (d?.principal ? null : 'no principal in the session status'),
    },
    {
      id: 'S04',
      title: 'academic year',
      binding: 'POST /api/v1/academic/years',
      path: () => '/api/v1/academic/years',
      expect: [201],
      given: 'academicYearId',
      body: (c) => ({
        name: `Smoke ${c.year}`,
        start_date: c.termStart,
        end_date: c.termEnd,
        is_current: false,
        status: 'active',
      }),
      keep: (d, c) => {
        c.academicYearId = d?.id;
      },
    },
    {
      // The class (S10a) and the cohort publish both need a grade level at this school with the level code.
      id: 'S04a',
      title: 'grade level',
      binding: 'POST /api/v1/academic/grade-levels',
      path: () => '/api/v1/academic/grade-levels',
      expect: [201],
      body: (c) => ({
        organization_id: c.organizationId,
        name: `Smoke level ${c.levelCode}`,
        code: c.levelCode,
        level: 1,
        education_level: 'primary',
      }),
      keep: (d, c) => {
        c.gradeLevelId = d?.id;
      },
    },
    {
      id: 'S05',
      title: 'level structure (row 16)',
      binding: 'POST /api/v1/academic/level-structures',
      path: () => '/api/v1/academic/level-structures',
      expect: [201],
      needs: ['schemaVariantId'],
      // Optional for a first school (coordinator decision, delegated, 2026-12-11): a first school
      // runs on grade levels alone (S04a); the level structure operations stay switched off
      // (locale-policy-operations.catalogue.ts, BP-ACADEMIC-LEVEL-001 not activated).
      optional: true,
      body: (c) => ({
        intent_id: randomUUID(),
        schema_variant_id: c.schemaVariantId,
        effective_from: c.termStart,
        organization_id: c.organizationId,
        levels: [{ code: c.levelCode, name: `Smoke level ${c.levelCode}`, ordinal: 1 }],
      }),
    },
    {
      id: 'S06',
      title: 'calendar draft (row 15)',
      binding: 'POST /api/v1/academic/calendars',
      path: () => '/api/v1/academic/calendars',
      expect: [201],
      needs: ['academicYearId'],
      body: (c) => ({
        intent_id: randomUUID(),
        academic_year_id: c.academicYearId,
        terms: [{ term_no: 1, label: 'Term 1', starts_on: c.termStart, ends_on: c.termEnd }],
      }),
      keep: (d, c) => {
        c.calendarDraftId = d?.id;
      },
    },
    {
      id: 'S07',
      title: 'calendar publish (row 15)',
      binding: 'POST /api/v1/academic/calendars/:id/publish',
      path: (c) => `/api/v1/academic/calendars/${c.calendarDraftId}/publish`,
      expect: [201],
      needs: ['calendarDraftId'],
      body: (c) => ({
        intent_id: randomUUID(),
        ...(c.supersedesCalendarId ? { supersedes_version_id: c.supersedesCalendarId } : {}),
      }),
      check: (d) => (d?.status === 'published' ? null : `calendar status ${d?.status}`),
      keep: (d, c) => {
        c.calendarVersionId = d?.id;
      },
    },
    {
      id: 'S08',
      title: 'cohort publish (row 18)',
      binding: 'POST /api/v1/academic/cohorts',
      path: () => '/api/v1/academic/cohorts',
      expect: [201],
      needs: ['calendarVersionId'],
      body: (c) => ({
        intent_id: randomUUID(),
        calendar_version_id: c.calendarVersionId,
        name: `Smoke cohort ${c.stamp}`,
        level_code: c.levelCode,
        capacity: 40,
      }),
      keep: (d, c) => {
        c.cohortVersionId = d?.id;
        c.cohortKey = d?.cohort_key;
      },
    },
    {
      id: 'S09',
      title: 'learner onboarding validate (row 50)',
      binding: 'POST /api/v1/schools/:organizationId/learner-onboarding',
      path: (c) => `/api/v1/schools/${c.organizationId}/learner-onboarding`,
      expect: [200],
      needs: ['cohortVersionId'],
      body: (c) => ({
        mode: 'validate',
        learner_number: `SMOKE-${c.stamp}`,
        first_name: 'Smoke',
        last_name: 'Learner',
        cohort_version_id: c.cohortVersionId,
        effective_from: c.date,
      }),
    },
    {
      id: 'S10',
      title: 'learner onboarding commit (row 50)',
      binding: 'POST /api/v1/schools/:organizationId/learner-onboarding',
      path: (c) => `/api/v1/schools/${c.organizationId}/learner-onboarding`,
      expect: [200, 201],
      needs: ['cohortVersionId'],
      body: (c) => ({
        mode: 'commit',
        intent_id: randomUUID(),
        learner_number: `SMOKE-${c.stamp}`,
        first_name: 'Smoke',
        last_name: 'Learner',
        cohort_version_id: c.cohortVersionId,
        effective_from: c.date,
      }),
      check: (d) => (d?.learner_id ? null : 'no learner_id returned'),
      keep: (d, c) => {
        c.learnerId = d?.learner_id;
      },
    },
    {
      // Attendance, timetable and report cards read who is in a class from classes and
      // student_enrollments (delegated decision 2026-12-11), so the school creates its class
      // there with the teacher as its class teacher.
      id: 'S10a',
      title: 'class create',
      binding: 'POST /api/v1/classes',
      path: () => '/api/v1/classes',
      expect: [201],
      needs: ['academicYearId', 'gradeLevelId', 'teacherStaffId'],
      body: (c) => ({
        name: `Smoke class ${c.stamp}`,
        organization_id: c.organizationId,
        academic_year_id: c.academicYearId,
        grade_level_id: c.gradeLevelId,
        class_teacher_id: c.teacherStaffId,
        capacity: 40,
      }),
      check: (d) => (d?.default_section_id ? null : 'no default_section_id returned'),
      keep: (d, c) => {
        c.classId = d?.id;
        c.sectionId = d?.default_section_id;
      },
    },
    {
      id: 'S10b',
      title: 'class enrolment',
      binding: 'POST /api/v1/enrollments',
      path: () => '/api/v1/enrollments',
      expect: [201],
      needs: ['learnerId', 'sectionId', 'gradeLevelId', 'academicYearId'],
      body: (c) => ({
        student_id: c.learnerId,
        class_section_id: c.sectionId,
        grade_level_id: c.gradeLevelId,
        academic_year_id: c.academicYearId,
        enrollment_date: c.date,
      }),
    },
    {
      id: 'S11',
      title: 'attendance policy draft (row 23)',
      binding: 'POST /api/v1/attendance/policies',
      path: () => '/api/v1/attendance/policies',
      expect: [201],
      body: () => ({
        intent_id: randomUUID(),
        configuration: {
          sessions: [{ id: CONFIGURED_SESSION }],
          statuses: ['PRESENT', 'ABSENT'],
          correction_window_days: 7,
        },
      }),
      keep: (d, c) => {
        c.policyDraftId = d?.id;
      },
    },
    {
      id: 'S12',
      title: 'attendance policy publish (row 23)',
      binding: 'POST /api/v1/attendance/policies/:id/publish',
      path: (c) => `/api/v1/attendance/policies/${c.policyDraftId}/publish`,
      expect: [201],
      needs: ['policyDraftId'],
      body: () => ({ intent_id: randomUUID() }),
      keep: (d, c) => {
        c.policyVersionId = d?.id;
      },
    },
    {
      // The class the school created (S10a): attendance resolves the cohort in classes.
      id: 'S13',
      actor: 'teacher',
      title: 'attendance session open (row 24)',
      binding: `POST ${S}`,
      path: () => S,
      expect: [201],
      needs: ['classId', 'policyVersionId'],
      body: (c) => ({
        intent_id: randomUUID(),
        cohort_id: c.classId,
        session_date: c.date,
        configured_session_id: CONFIGURED_SESSION,
      }),
      keep: (d, c) => {
        c.sessionId = d?.id;
        c.rosterVersion = d?.roster_version;
      },
    },
    {
      id: 'S14',
      actor: 'teacher',
      title: 'attendance roster read (row 28)',
      binding: `GET ${S}/:id/roster`,
      path: (c) => `${S}/${c.sessionId}/roster?limit=100`,
      expect: [200],
      needs: ['sessionId', 'learnerId'],
      check: (d, c) =>
        items(d).some((e) => e?.learner_id === c.learnerId)
          ? null
          : 'the onboarded learner is not on the roster',
    },
    {
      id: 'S15',
      actor: 'teacher',
      title: 'attendance commit (rows 25, 26)',
      binding: `POST ${S}/:id/commits`,
      path: (c) => `${S}/${c.sessionId}/commits`,
      expect: [201],
      needs: ['sessionId', 'rosterVersion', 'policyVersionId', 'learnerId'],
      body: (c) => ({
        intent_id: randomUUID(),
        base_roster_version: c.rosterVersion,
        policy_version_id: c.policyVersionId,
        marks: [{ learner_id: c.learnerId, status: 'PRESENT' }],
      }),
      check: (d) => (d?.entry_count === 1 ? null : `entry_count ${d?.entry_count}`),
      keep: (d, c) => {
        c.commitId = d?.commit_id;
      },
    },
    {
      id: 'S16',
      actor: 'teacher',
      title: 'attendance commit read back (row 27)',
      binding: `GET ${S}/:id/commit`,
      path: (c) => `${S}/${c.sessionId}/commit?limit=100`,
      expect: [200],
      needs: ['commitId', 'learnerId'],
      check: (d, c) => {
        const mark = items(d?.marks).find((m) => m?.learner_id === c.learnerId);
        if (d?.commit_id !== c.commitId) return 'read back a different commit';
        return mark?.committed_status === 'PRESENT' ? null : 'the learner is not read back PRESENT';
      },
    },
  ];
}

/** One result per step. `send(method, path, body)` resolves { status, json } or rejects on a transport error. */
export async function runSmoke({
  send,
  catalogue,
  context,
  allowUncatalogued = false,
  plan = steps(),
  sendAs = {},
}) {
  const c = { ...context };
  const results = [];
  for (const step of plan) {
    const [method] = step.binding.split(' ');
    const op = catalogue.get(step.binding) ?? null;
    const base = {
      id: step.id,
      title: step.title,
      method,
      binding: step.binding,
      op,
      ...(step.actor ? { actor: step.actor } : {}),
    };
    if (step.given && c[step.given]) {
      results.push({
        ...base,
        outcome: 'given',
        detail: 'supplied by the operator, not created by a released route',
      });
      continue;
    }
    const missing = (step.needs ?? []).filter(
      (k) => c[k] === undefined || c[k] === null || c[k] === ''
    );
    if (missing.length > 0) {
      results.push(
        step.optional
          ? { ...base, outcome: 'optional', detail: `not run: needs ${missing.join(', ')}` }
          : { ...base, outcome: 'skipped', detail: `needs ${missing.join(', ')}` }
      );
      continue;
    }
    if (!op && !allowUncatalogued) {
      results.push({
        ...base,
        outcome: 'refused',
        status: null,
        code: 'NOT_CATALOGUED',
        detail: 'no catalogue entry on this checkout; not requested',
      });
      continue;
    }
    let res;
    try {
      const as = (step.actor && sendAs[step.actor]) || send;
      res = await as(method, step.path(c), step.body ? step.body(c) : undefined);
    } catch (error) {
      results.push({ ...base, outcome: 'failed', detail: `transport: ${error.message}` });
      continue;
    }
    const code = errorCode(res) ?? null;
    if (!step.expect.includes(res.status)) {
      const outcome =
        (res.status >= 400 && res.status < 500) || (res.status === 503 && code)
          ? 'refused'
          : 'failed';
      const sub = refusalCodes(res);
      if (step.optional && res.status === 404 && code === 'RELEASE.OPERATION.DISABLED') {
        results.push({
          ...base,
          outcome: 'optional',
          status: res.status,
          code,
          detail: 'switched off in this release',
        });
        continue;
      }
      results.push({ ...base, outcome, status: res.status, code, ...(sub ? { detail: sub } : {}) });
      continue;
    }
    const d = data(res);
    const reason = step.check ? step.check(d, c) : null;
    if (reason) {
      results.push({ ...base, outcome: 'failed', status: res.status, code, detail: reason });
      continue;
    }
    if (step.keep) step.keep(d, c);
    results.push({ ...base, outcome: 'pass', status: res.status });
  }
  return results;
}

/** Registered sub-codes in error.details.errors (codes only, never values). */
export function refusalCodes(res) {
  const errors = res?.json?.error?.details?.errors;
  if (!Array.isArray(errors)) return null;
  const codes = errors
    .map((e) => e?.code)
    .filter((code) => typeof code === 'string' && /^[A-Z0-9_.]{1,64}$/.test(code));
  return codes.length > 0 ? [...new Set(codes)].join(',') : null;
}

export function line(r) {
  const parts = [r.outcome.toUpperCase().padEnd(7), r.id, r.binding, `[${r.op ?? 'uncatalogued'}]`];
  if (r.actor) parts.push(`as=${r.actor}`);
  if (r.status !== undefined) parts.push(`status=${r.status ?? '-'}`);
  if (r.code) parts.push(`code=${r.code}`);
  if (r.detail) parts.push(`(${r.detail})`);
  return `${parts.join(' ')} ${r.title}`;
}

/** An optional step that did not run, or that the release switched off, does not block a first school. */
export const exitCode = (results) =>
  results.length > 0 && results.every((r) => r.outcome === 'pass' || r.outcome === 'optional')
    ? 0
    : 1;

/** Steps that passed only because --allow-uncatalogued requested an uncatalogued route. */
export const uncataloguedPasses = (results) =>
  results.filter((r) => r.outcome === 'pass' && !r.op).length;

export function summary(results) {
  const counts = Object.groupBy(results, (r) => r.outcome);
  const n = uncataloguedPasses(results);
  const state =
    exitCode(results) !== 0
      ? 'NOT REACHED'
      : n > 0
        ? `WORKING uncatalogued=${n} (diagnosis)`
        : 'WORKING';
  return `STEP14 ${Object.entries(counts)
    .map(([k, v]) => `${k}=${v.length}`)
    .join(' ')} first_school=${state}`;
}

function args(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i].replace(/^--/, '');
    if (key === 'allow-uncatalogued') out[key] = true;
    else out[key] = argv[(i += 1)];
  }
  for (const k of ['origin', 'ca', 'organization'])
    if (!out[k]) throw new Error(`--${k} is required`);
  if (!out.sessions === !out.login)
    throw new Error('give exactly one of --sessions (with --account) or --login');
  if (out.sessions && !out.account) throw new Error('--account is required with --sessions');
  return out;
}

const envFile = (path) =>
  new Map(
    readFileSync(path, 'utf8')
      .split('\n')
      .filter((l) => l.includes('=') && !l.startsWith('#'))
      .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)])
  );

async function session(a, request, account = a.account, loginFile = a.login) {
  if (a.sessions) {
    const kept = JSON.parse(readFileSync(a.sessions, 'utf8'))[account];
    if (!kept?.cookie || !kept?.csrf) throw new Error(`no kept session for ${account}`);
    return kept;
  }
  const creds = envFile(loginFile);
  const login = await request('POST', '/api/v1/auth/web-session/login', {
    body: { email: creds.get('EMAIL'), password: creds.get('PASSWORD') },
  });
  const cookie = (login.headers['set-cookie'] ?? [])
    .find((v) => v.startsWith(`${COOKIE}=`))
    ?.split(';')[0];
  const csrf = login.json?.data?.csrfToken;
  if (login.status !== 200 || !cookie || !csrf)
    throw new Error(`sign-in refused: status=${login.status} code=${errorCode(login) ?? '-'}`);
  return { cookie, csrf };
}

async function main() {
  const a = args(process.argv.slice(2));
  const { request } = client(a.origin, readFileSync(a.ca));
  const sender =
    ({ cookie, csrf }) =>
    (method, path, body) =>
      request(method, path, {
        headers: { Cookie: cookie, ...(method === 'GET' ? {} : { 'x-bp-csrf': csrf }) },
        body,
      });
  const send = sender(await session(a, request));
  // Attendance session steps are a teacher's capability (BP-ATTENDANCE-SESSION-001), not the administrator's.
  const teacher =
    a['teacher-account'] || a['teacher-login']
      ? sender(await session(a, request, a['teacher-account'], a['teacher-login']))
      : undefined;
  const date = a.date ?? new Date().toISOString().slice(0, 10);
  const year = date.slice(0, 4);
  const context = {
    organizationId: a.organization,
    date,
    year,
    stamp: Date.now().toString(36),
    termStart: a['term-start'] ?? `${year}-01-01`,
    termEnd: a['term-end'] ?? `${year}-12-31`,
    levelCode: a['level-code'] ?? 'G1',
    academicYearId: a['academic-year'],
    schemaVariantId: a['schema-variant'],
    // The teacher's staff id, for the class teacher of S10a: no released route gives it to the administrator.
    teacherStaffId: a['teacher-staff'],
    supersedesCalendarId: a['supersedes-calendar'],
  };
  const catalogue = await loadCatalogue(a.catalogue ?? DEFAULT_CATALOGUE);
  const results = await runSmoke({
    send,
    catalogue,
    context,
    allowUncatalogued: a['allow-uncatalogued'] === true,
    sendAs: teacher ? { teacher } : {},
  });
  for (const r of results) console.log(line(r));
  console.log(summary(results));
  process.exitCode = exitCode(results);
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  main().catch((error) => {
    console.error(`first-school-smoke: ${error.message}`);
    process.exitCode = 1;
  });
}
