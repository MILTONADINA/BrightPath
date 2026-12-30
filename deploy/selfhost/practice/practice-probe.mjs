// PRACTICE STACK ONLY. One pass of HTTP requests against a running practice stack, printed as table rows.
// Uses the sessions kept by signin-practice.mjs and the non-secret seeded ids of seed/e2e-principals.mjs, plus
// E2E_ROSTER_CLASS_ID (classes.id of the E2E_ROSTER_CLASS cohort), which the operator appends to a copy of that file.
// ADMIN is the seeded label-only administrator the staging journeys use; ADMIN_GRANTED holds a live SCHOOL grant.
// Prints status and registered error code per request; never a cookie, token, body or credential.
//
//   node practice-probe.mjs --origin https://<practice host>:<port> --ca <ca.pem> --sessions <sessions.json> \
//     --fixtures <e2e-fixtures.local.env> --label <boot label> [--only setup|served|journeys|reads] [--repeat-ms 13000] [--session-date YYYY-MM-DD]
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { client, errorCode } from './signin-practice.mjs';
import { webSessionClient } from '../seed/web-session-client.mjs';

function args(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 2) out[argv[i].replace(/^--/, '')] = argv[i + 1];
  for (const k of ['origin', 'ca', 'sessions', 'fixtures', 'label']) if (!out[k]) throw new Error(`--${k} is required`);
  return out;
}

function fixtures(path) {
  const map = new Map();
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const i = line.indexOf('=');
    if (i > 0 && !line.startsWith('#')) map.set(line.slice(0, i), line.slice(i + 1).replace(/^'|'$/g, ''));
  }
  return (key) => {
    const value = map.get(key);
    if (!value) throw new Error(`fixture ${key} missing`);
    return value;
  };
}

/** The thirteen journeys staging could not prove (docs/evidence/staging-journeys-20261127-run4.md, class (c)). */
function journeys(f) {
  const conduct = '/api/v1/disciplinary/conduct/cases';
  return [
    ['J01 BP-REPORT-CARD-ISSUE-001', `/api/v1/report-cards/student/${f('E2E_REPORT_CARD_LEARNER_ID')}?termId=${f('E2E_REPORT_CARD_TERM_ID')}`],
    ['J02 BP-BLUEPRINT-0734-001/0741-001 case list', conduct],
    ['J03 BP-BLUEPRINT-0741-001 purpose tabs', conduct],
    ['J04 BP-BLUEPRINT-0735-001 protective measure', conduct],
    ['J05 BP-BLUEPRINT-0743-001 no receipts', conduct],
    ['J06 BP-BLUEPRINT-0743-001 inaccessible notice', conduct],
    ['J07 BP-BLUEPRINT-0743-001 accessible notice', conduct],
    ['J08 BP-BLUEPRINT-0743-FINDING-001 finalize', conduct],
    ['J09 BP-TRANSPORT-ROUTE-001 add route', '/api/v1/transport/routes'],
    ['J10 BP-TRANSPORT-ROUTE-001 publish route', '/api/v1/transport/routes'],
    ['J11 BP-TRANSPORT-ASSIGN-001 assign seat', '/api/v1/transport/assignments'],
    ['J12 BP-TRANSPORT-ASSIGN-001 not assigned', '/api/v1/transport/assignments'],
    ['J13 BP-ICT-SUPPORT-TICKET-001', '/api/v1/it-support/tickets'],
  ].map(([name, path]) => ({ name, account: 'ADMIN', method: 'GET', path }));
}

function cases(f, today) {
  return [
    { name: 'P1 liveness probe', account: null, method: 'GET', path: '/api/v1/health' },
    {
      name: 'S1 list A read BP-GRADE-PUBLISH-001 publication.grade.published.read',
      account: 'ADMIN_GRANTED', method: 'GET', path: `/api/v1/academic-publication/grades/published?assessment_id=${f('E2E_GRADE_ASSESSMENT_ID')}`,
    },
    {
      name: 'S2 list A read BP-GRADE-DRAFT-001 publication.grade.draft.cohort.read',
      account: 'TEACHER', method: 'GET', path: `/api/v1/academic-publication/grades/drafts/${f('E2E_TEACHER_GRADE_ASSESSMENT_ID')}/cohort`,
    },
    {
      name: 'S3 list A write BP-ATTENDANCE-POLICY-001 attendance.policy.draft',
      account: 'ADMIN_GRANTED', method: 'POST', path: '/api/v1/attendance/policies', keep: 'policy',
      body: { intent_id: randomUUID(), configuration: { sessions: [{ id: 'morning' }], statuses: ['PRESENT', 'ABSENT'], correction_window_days: 7 } },
    },
    {
      name: 'S4 list A write BP-ATTENDANCE-POLICY-001 attendance.policy.publish',
      account: 'ADMIN_GRANTED', method: 'POST', path: (kept) => `/api/v1/attendance/policies/${kept.policy ?? '00000000-0000-4000-8000-000000000000'}/publish`,
      body: { intent_id: randomUUID() },
    },
    {
      name: 'S5 list A write BP-ATTENDANCE-SESSION-001 attendance.session.open',
      account: 'TEACHER', method: 'POST', path: '/api/v1/attendance/configured-sessions',
      body: { intent_id: randomUUID(), cohort_id: f('E2E_ROSTER_CLASS_ID'), session_date: today, configured_session_id: 'morning' },
    },
    {
      name: 'S6 list A money read BP-FIN-VIEW-001 finance.report.view',
      account: 'PREPARER', method: 'GET', path: '/api/v1/finance/ledger-reports/settlements',
    },
    {
      name: 'S7 list A money write BP-FIN-MANUAL-SETTLEMENT-001 finance.settlement.record_manual',
      account: 'PREPARER', method: 'POST', path: '/api/v1/finance/settlements/manual', body: {},
    },
    {
      name: 'O1 compiled list A op left out of the STAGED profile (publication.grade.history.read)',
      account: 'ADMIN_GRANTED', method: 'GET', path: `/api/v1/academic-publication/grades/history/${f('E2E_GRADE_CORRECT_LEARNER_ID')}`,
    },
    {
      name: 'O2 admitted op without a session',
      account: null, method: 'GET', path: `/api/v1/academic-publication/grades/published?assessment_id=${f('E2E_GRADE_ASSESSMENT_ID')}`,
    },
    {
      name: 'A1 BFF password sign-in (rows 5/7, pre-principal)',
      account: null, method: 'POST', path: '/api/v1/auth/web-session/login',
      body: { email: 'nobody.practice@example.org', password: 'not-a-real-password-0000' },
    },
    { name: 'A2 BFF session status (pre-principal)', account: 'ADMIN', method: 'GET', path: '/api/v1/auth/web-session/status' },
    ...journeys(f),
  ];
}

async function main() {
  const a = args(process.argv.slice(2));
  const { request } = client(a.origin, readFileSync(a.ca));
  const sessions = Object.fromEntries(Object.entries(JSON.parse(readFileSync(a.sessions, 'utf8')))
    .map(([name, state]) => [name, webSessionClient(request, {}, state)]));
  const f = fixtures(a.fixtures);
  const today = a['session-date'] ?? new Date().toISOString().slice(0, 10);
  const prefixes = { setup: ['P', 'S3', 'S4'], served: ['P', 'S'], journeys: ['P', 'J'], reads: ['P', 'S1', 'S2', 'S6', 'O', 'A', 'J'] }[a.only ?? ''] ?? null;
  const list = cases(f, today).filter((c) => !prefixes || prefixes.some((p) => c.name.startsWith(p)));
  const kept = {};
  let previous = null;
  for (const c of list) {
    const path = typeof c.path === 'function' ? c.path(kept) : c.path;
    const session = c.account ? sessions[c.account] : null;
    if (c.account && !session) throw new Error(`no session kept for ${c.account}`);
    const headers = session
      ? { Cookie: session.cookie, ...(c.method === 'GET' ? {} : { 'x-bp-csrf': session.csrf }) }
      : {};
    // Repeating one route back to back trips the per-route rate limit in development; space repeats out.
    if (path === previous) await new Promise((done) => setTimeout(done, Number(a['repeat-ms'] ?? 13_000)));
    previous = path;
    const res = await (session ? session.request : request)(c.method, path, { headers, body: c.body });
    if (c.keep && typeof res.json?.data?.id === 'string') kept[c.keep] = res.json.data.id;
    const route = path.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, ':id').replace(/\?.*$/, '');
    console.log(`| ${a.label} | ${c.name} | ${c.account ?? 'none'} | ${c.method} ${route} | ${res.status} | ${errorCode(res) ?? '-'} |`);
  }
}

main().catch((error) => {
  console.error(`practice-probe: ${error.message}`);
  process.exitCode = 1;
});
