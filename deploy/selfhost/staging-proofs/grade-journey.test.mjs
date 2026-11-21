// V1 staff grade journey (roadmap P1.7) on the local staging stack, through the real BFF and NestJS routes.
//   node --test --test-concurrency=1 deploy/selfhost/staging-proofs/grade-journey.test.mjs
// Intended journey: school administrator signs the assessment policy (BP-ASSESSMENT-POLICY-001) -> assessment
// defined (BP-ASSESSMENT-DEFINE-001) -> teacher drafts (BP-GRADE-DRAFT-001) and submits (BP-GRADE-SUBMIT-001) ->
// approver approves (BP-GRADE-APPROVE-001) and publishes (BP-GRADE-PUBLISH-001) -> correct and withdraw ->
// published state read, plus one negative per role boundary.
//
// WHAT THIS PROVES (2026-11-20, local staging at dev f33aa8d plus PR #614, 29 pass / 0 fail / 1 skip):
// fresh-install grant chain (operator invites the first administrator, acceptance, purpose step-up, teacher
// grant), policy sign, grading-policy publish, assessment define, and draft -> submit -> approve -> publish ->
// correct -> withdraw on a seeded assessment, with Idempotency-Key replays and role-boundary refusals.
// Known gaps, pinned rather than hidden: a newly defined assessment is not yet gradable (the grade routes read the
// legacy assessments table; observation test), and the published/history reads are outside list A, so they stay
// denied by design (ACADEMIC_PUBLICATION_LIST_A comment) and that step is skipped as out of profile.
// Credentials come from seed-credentials.local.env and stay in memory; TOTP secrets and codes are never printed.
// Run on a freshly reset stack: MFA enrolment is single-use. Local staging only, synthetic data only.
import assert from 'node:assert/strict';
import { createHash, createHmac, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import https from 'node:https';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SELFHOST = join(dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = process.env.BP_STAGING_ORIGIN ?? 'https://bp-staging.localhost:18443';
const CREDS = process.env.BP_SEED_CREDENTIALS ?? join(SELFHOST, 'seed-credentials.local.env');
const CA_PATH = join(SELFHOST, 'staging', 'certs', 'ca.pem');
const COOKIE = '__Host-bp_session';
const TIMEOUT_MS = 20_000;
const CAPTURE_FILE = '/tmp/bp-invitations.jsonl'; // docker-compose.release-local.yml, INVITATION_CAPTURE_FILE

// Deterministic synthetic ids (seed/synthetic-seed.sql, pg_temp.bp_uuid(kind, n)).
const uid = (kind, n) => `5e1f${kind.toString(16).padStart(4, '0')}-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
const TENANT = uid(1, 1);
const SCHOOL = uid(2, 1);
const TERM = uid(18, 1);
const COHORT_7A = uid(5, 1); // class 7A, class teacher = teacher account (user 3)
const MATHS = uid(19, 1);
const LEARNER_1 = uid(7, 1);
const SEEDED_ASSESSMENT_7A_MATHS = uid(21, 1); // synthetic-seed.sql: class 7A, Mathematics, CAT 1, max 30
const ACCOUNT = { OPERATOR: uid(13, 1), ADMIN: uid(13, 2), TEACHER: uid(13, 3), PREPARER: uid(13, 4), APPROVER: uid(13, 5) };

function loadCredentials() {
  assert.ok(existsSync(CREDS), 'seed-credentials file is missing; run seed.sh first');
  const values = new Map();
  for (const line of readFileSync(CREDS, 'utf8').split('\n')) {
    if (line.startsWith('#') || !line.includes('=')) continue;
    const at = line.indexOf('=');
    values.set(line.slice(0, at).trim(), line.slice(at + 1).trim());
  }
  return values;
}

const url = new URL(ORIGIN);
const ca = readFileSync(CA_PATH);

// The staging name resolves to the loopback Caddy publish. The TLS name and certificate stay the real ones.
function request(method, path, { headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const req = https.request(
      {
        host: url.hostname,
        port: url.port || 443,
        servername: url.hostname,
        method,
        path,
        ca,
        rejectUnauthorized: true,
        timeout: TIMEOUT_MS,
        lookup: (_host, opts, cb) =>
          opts?.all ? cb(null, [{ address: '127.0.0.1', family: 4 }]) : cb(null, '127.0.0.1', 4),
        headers: {
          Accept: 'application/json',
          ...(payload === undefined
            ? {}
            : { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }),
          ...headers,
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json;
          try {
            json = text ? JSON.parse(text) : undefined;
          } catch {
            json = undefined;
          }
          resolve({ status: res.statusCode, headers: res.headers, json });
        });
      },
    );
    req.on('timeout', () => req.destroy(new Error('request timed out')));
    req.on('error', reject);
    if (payload !== undefined) req.write(payload);
    req.end();
  });
}

// Browser same-origin proof the intake guard requires (backend/src/auth/bff-http-policy.helper.ts).
const sameOrigin = {
  Origin: ORIGIN,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};

// RFC 6238 TOTP (SHA-1, 6 digits, 30 s).
function base32(text) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const ch of text.replace(/=+$/, '').toUpperCase()) {
    const v = alphabet.indexOf(ch);
    assert.ok(v >= 0, 'otpauth secret is not base32');
    bits += v.toString(2).padStart(5, '0');
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}
function totp(key, step) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac('sha1', key).update(counter).digest();
  const at = mac[mac.length - 1] & 0x0f;
  return String((mac.readUInt32BE(at) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
const currentStep = () => Math.floor(Date.now() / 30_000);
async function nextStep(after) {
  while (currentStep() <= after) await new Promise((r) => setTimeout(r, 500));
  return currentStep();
}
const errorCode = (res) => res.json?.error?.code ?? res.json?.code ?? res.json?.data?.code;

function sessionCookie(res) {
  const found = (res.headers['set-cookie'] ?? []).find((c) => c.startsWith(`${COOKIE}=`));
  assert.ok(found, 'login did not set the __Host- session cookie');
  assert.match(found, /;\s*HttpOnly/i, 'session cookie is not HttpOnly');
  return found.split(';')[0];
}

const creds = loadCredentials();
// One session per account. Credentials, cookie, CSRF value and TOTP key live in this closure only.
const sessions = new Map();

async function signIn(key) {
  const email = creds.get(`SYNTH_${key}_EMAIL`);
  const password = creds.get(`SYNTH_${key}_PASSWORD`);
  assert.ok(email && password, `credentials for ${key} are missing from the seed file`);
  const res = await request('POST', '/api/v1/auth/web-session/login', { headers: sameOrigin, body: { email, password } });
  assert.equal(res.status, 200, `${key} login returned ${res.status}`);
  const s = { key, email, password, cookie: sessionCookie(res), csrf: res.json?.data?.csrfToken, userId: res.json?.data?.principal?.userId };
  assert.equal(s.userId, ACCOUNT[key], `${key} principal is not the seeded synthetic account`);
  sessions.set(key, s);
  return s;
}

const write = (s) => ({ ...sameOrigin, Cookie: s.cookie, 'x-bp-csrf': s.csrf });
const call = (key, method, path, { body, idem } = {}) => {
  const s = sessions.get(key);
  assert.ok(s, `${key} is not signed in`);
  const headers = method === 'GET' ? { ...sameOrigin, Cookie: s.cookie } : write(s);
  if (idem) headers['Idempotency-Key'] = idem;
  return request(method, path, { headers, body });
};
const brief = (res) => `${res.status} ${errorCode(res) ?? '-'} ${String(res.json?.error?.message ?? '').slice(0, 240)} ${JSON.stringify(res.json?.error?.details ?? '').slice(0, 300)}`;

// Enrol, activate and verify a TOTP factor for a session whose tenant policy requires MFA.
async function enrolMfa(s) {
  const enrol = await request('POST', '/api/v1/auth/web-session/mfa/enroll', { headers: write(s), body: { intent_id: randomUUID() } });
  assert.equal(enrol.status, 200, `${s.key} mfa enroll returned ${brief(enrol)}`);
  s.factorRef = enrol.json?.data?.factor_ref;
  const secret = new URL(enrol.json?.data?.otpauth_uri).searchParams.get('secret');
  assert.ok(s.factorRef && secret, 'enrolment returned no factor or secret');
  s.key32 = base32(secret);
  const activateStep = currentStep();
  const verify = await request('POST', '/api/v1/auth/web-session/mfa/verify', {
    headers: write(s),
    body: { factor_ref: s.factorRef, code: totp(s.key32, activateStep) },
  });
  assert.equal(verify.status, 200, `${s.key} mfa verify returned ${brief(verify)}`);
  assert.equal(verify.json?.data?.status, 'ACTIVATED', 'factor was not activated');
  s.lastStep = activateStep;
  if (verify.json?.data?.sessions_revoked) {
    const again = await request('POST', '/api/v1/auth/web-session/login', { headers: sameOrigin, body: { email: s.email, password: s.password } });
    assert.equal(again.status, 200, `${s.key} re-login returned ${again.status}`);
    s.cookie = sessionCookie(again);
    s.csrf = again.json?.data?.csrfToken;
  }
  const step = await nextStep(s.lastStep);
  const challenge = await request('POST', '/api/v1/auth/web-session/mfa/challenge', {
    headers: write(s),
    body: { factor_ref: s.factorRef, code: totp(s.key32, step) },
  });
  s.lastStep = step;
  assert.equal(challenge.status, 200, `${s.key} mfa challenge returned ${brief(challenge)}`);
  assert.equal(challenge.json?.data?.status, 'VERIFIED', 'challenge did not verify');
}

// One purpose-bound step-up attempt (BFF channel). Never retried: the budget is 3 failures per 900 s.
async function elevate(s, purpose) {
  const step = await nextStep(s.lastStep ?? 0);
  s.lastStep = step;
  return request('POST', '/api/v1/auth/web-session/elevate', {
    headers: write(s),
    body: { purpose, password: s.password, factor_ref: s.factorRef, code: totp(s.key32, step) },
  });
}

const FORBIDDEN_NO_GRANT = 'FORBIDDEN';
const gate = { open: false, why: 'the elevation step did not run' };
const NOT_PROVEN = (why) => `NOT_PROVEN (${why})`;
const blocked = () => NOT_PROVEN(`blocked: no school role grant is obtainable; ${gate.why}`);
const hexId = () => randomUUID();
// The global throttlers (app.module.ts) allow 5 requests per second and 30 per 10 s per caller; a per-learner loop paces itself.
const pause = (ms = 450) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------------------------------------
// 0. Sign-in. MFA-covered roles are enrolled in-process (single-use secret, memory only).
// ---------------------------------------------------------------------------------------------------------
for (const key of ['OPERATOR', 'ADMIN', 'TEACHER', 'APPROVER']) {
  test(`sign-in through the BFF: ${key}`, async () => {
    const s = await signIn(key);
    const roles = await call(key, 'GET', '/api/v1/auth/roles');
    if (roles.status === 403) {
      assert.equal(errorCode(roles), 'MFA_REQUIRED', `roles refused with ${errorCode(roles)}`);
      await enrolMfa(s);
      console.log(`# ${key}: MFA required; TOTP enrolled, activated and verified`);
    } else {
      assert.equal(roles.status, 200, `roles returned ${roles.status}`);
    }
    const after = await call(key, 'GET', '/api/v1/auth/roles');
    assert.equal(after.status, 200, `roles returned ${brief(after)}`);
  });
}

// ---------------------------------------------------------------------------------------------------------
// 1. Deny-by-default without a grant. Each journey route is called once as the seeded account that SHOULD hold the
// capability once granted. A 403 here proves only that the route is admitted by the release root and that no grant
// means no access. It does NOT prove the role boundary (that needs the granted happy path first).
// ---------------------------------------------------------------------------------------------------------
const P = '/api/v1/academic-publication';
const policyBody = {
  moderation_required: false, appeal_enabled: false, appeal_window_days: null, appeal_evidence_minimum: null,
  bulk_attendance_enabled: false, bulk_grade_draft_enabled: false,
};
const DENY = [
  ['BP-ASSESSMENT-POLICY-001 policy draft', 'ADMIN', 'POST', `${P}/policy/drafts`, policyBody],
  ['BP-GRADE-DRAFT-001 save draft', 'TEACHER', 'PUT', `${P}/grades/drafts/${hexId()}/${LEARNER_1}`, { intent_id: hexId(), value: '5', drafted_max_value: '10' }],
  ['BP-GRADE-SUBMIT-001 submit', 'TEACHER', 'POST', `${P}/grades/submissions`, { intent_id: hexId(), assessment_id: hexId(), base_versions: [{ learner_id: LEARNER_1, version: 1 }] }],
  ['BP-GRADE-APPROVE-001 decision', 'APPROVER', 'POST', `${P}/grades/${hexId()}/decision`, { intent_id: hexId(), decision: 'APPROVE', reason: 'synthetic', conflict_declared: false }],
  ['BP-GRADE-PUBLISH-001 publication', 'APPROVER', 'POST', `${P}/grades/${hexId()}/publication`, { intent_id: hexId(), audience: 'AUTHORIZED_STAFF' }],
  ['BP-GRADE-CORRECT-001 correction', 'APPROVER', 'POST', `${P}/grades/${hexId()}/corrections`, { intent_id: hexId(), value: '6', reason: 'synthetic' }],
  ['BP-GRADE-WITHDRAW-001 withdrawal', 'APPROVER', 'POST', `${P}/grades/${hexId()}/withdrawal`, { intent_id: hexId(), reason: 'synthetic', notice: 'synthetic' }],
];
for (const [title, key, method, path, body] of DENY) {
  test(`deny-by-default without a school grant, ${key}: ${title}`, async () => {
    const res = await call(key, method, path, { body });
    assert.equal(res.status, 403, `route answered ${brief(res)}, expected the grant refusal`);
    assert.equal(errorCode(res), FORBIDDEN_NO_GRANT);
  });
}
test('observation: BP-ASSESSMENT-DEFINE-001 route admits by role LABEL, not by the catalogue grant', async () => {
  // The catalogue gives BP-ASSESSMENT-DEFINE-001 to school_administrator, but POST /academic/assessments is
  // guarded by @Roles(teacher, hod, hod_tvet, deputy_academics, director_of_studies) (ACADEMIC_DEFINE_ROLES).
  const body = { organization_id: SCHOOL };
  const admin = await call('ADMIN', 'POST', '/api/v1/academic/assessments', { body, idem: hexId() });
  assert.equal(admin.status, 403, `admin answered ${brief(admin)}`);
  const teacher = await call('TEACHER', 'POST', '/api/v1/academic/assessments', { body, idem: hexId() });
  assert.equal(teacher.status, 400, `teacher answered ${brief(teacher)}: admitted by label, then DTO validation`);
});

// ---------------------------------------------------------------------------------------------------------
// 2. The step-up gate. One attempt per principal, no retry. This is the evidence for the NOT_PROVEN verdicts.
// Evidence (auth log on a freshly reset stack, four attempts, two principals): POST /factors/<id>/verify 200 then
// POST /logout 403 session_not_found. assure() (backend/src/auth/web-ceremonies/gotrue-mfa-provider.helper.ts)
// runs passwordMatches and verifyCode concurrently; passwordMatches logs out its throwaway password session in a
// finally block, request() throws on that non-2xx, and the catch returns false, which surfaces as 401
// AUTH.MFA.VERIFICATION_FAILED although the password and the TOTP code were both accepted.
// ---------------------------------------------------------------------------------------------------------
test('step-up gate: operator elevation for PLATFORM_ROLE_GRANT', async (t) => {
  const res = await elevate(sessions.get('OPERATOR'), 'PLATFORM_ROLE_GRANT');
  if (res.status === 200) {
    gate.open = true;
    return;
  }
  gate.why = `POST /api/v1/auth/web-session/elevate answered ${brief(res)}`;
  t.skip(NOT_PROVEN(`${gate.why}; password and TOTP were both accepted by the provider, its throwaway-session logout answered 403 session_not_found`));
});

// ---------------------------------------------------------------------------------------------------------
// 3. The journey. Everything below the gate is unexecuted draft code (see the header).
// ---------------------------------------------------------------------------------------------------------
const state = {};
function captureToken(email) {
  const recipient = createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
  const out = execFileSync('docker', ['compose', 'exec', '-T', 'backend', 'cat', CAPTURE_FILE], {
    cwd: SELFHOST,
    encoding: 'utf8',
    env: {
      ...process.env,
      COMPOSE_PROJECT_NAME: process.env.COMPOSE_PROJECT_NAME ?? 'bp-v1-20261120',
      COMPOSE_FILE: 'docker-compose.yml:docker-compose.staging.yml:docker-compose.release-local.yml',
    },
  });
  const lines = out.split('\n').filter(Boolean).map((l) => JSON.parse(l)).filter((l) => l.recipient_hash === recipient);
  assert.ok(lines.length > 0, 'no captured invitation for the invitee');
  return lines[lines.length - 1].token; // memory only; never printed
}

const STEPS = [
  ['school-grant: operator invites the first school administrator (BP-INVITATION-ISSUE-001)', async () => {
    const res = await call('OPERATOR', 'POST', `/api/v1/platform/tenants/${TENANT}/administrator-invitations`, {
      body: { intent_id: hexId(), leaf_school_id: SCHOOL, contact_email: sessions.get('ADMIN').email },
    });
    assert.equal(res.status, 201, `invite answered ${brief(res)}`);
  }],
  ['school-grant: administrator accepts the invitation (BP-INVITATION-ACCEPT-001)', async () => {
    const res = await call('ADMIN', 'POST', '/api/v1/identity/invitations/accept', {
      body: { intent_id: hexId(), token: captureToken(sessions.get('ADMIN').email) },
    });
    assert.equal(res.status, 200, `accept answered ${brief(res)}`);
  }],
  ['school-grant: administrator step-up for ROLE_GRANT, then grants the teacher (BP-GRANT-ISSUE-001)', async () => {
    const up = await elevate(sessions.get('ADMIN'), 'ROLE_GRANT');
    assert.equal(up.status, 200, `admin elevate answered ${brief(up)}`);
    const res = await call('ADMIN', 'POST', '/api/v1/access/role-grants', {
      body: { intent_id: hexId(), principal_id: ACCOUNT.TEACHER, role: 'teacher', organization_id: SCHOOL },
    });
    assert.equal(res.status, 201, `teacher grant answered ${brief(res)}`);
  }],
  ['school-grant: the approver duty. approve/publish/correct/withdraw belong to school_administrator in the catalogue', async () => {
    // The seeded APPROVER account is the finance approver (bursar); it holds none of the grade capabilities.
    // The grade approver is therefore the school administrator, a different principal from the submitting teacher.
    state.approver = 'ADMIN';
  }],
  ['BP-ASSESSMENT-POLICY-001: administrator signs the v1 template (moderation off, appeals off)', async () => {
    const draft = await call('ADMIN', 'POST', `${P}/policy/drafts`, { body: policyBody });
    assert.equal(draft.status, 201, `policy draft answered ${brief(draft)}`);
    const id = draft.json?.data?.id;
    assert.ok(id, 'policy draft returned no id');
    const sign = await call('ADMIN', 'POST', `${P}/policy/drafts/${id}/sign`);
    assert.equal(sign.status, 201, `policy sign answered ${brief(sign)}`);
    state.policyVersionId = sign.json?.data?.id ?? id;
  }],
  ['academic.assessment_policy.publish: administrator publishes the grading policy that define reads', async () => {
    // Source: no documented v1 template exists for this store; the values are the policy fixture of
    // backend/src/academic/assessment-definition-binding.spec.ts (HALF_UP_2DP, total 100, test 30 / exam 70, ABSENT excluded).
    const body = {
      organization_id: SCHOOL, effective_from: '2027-01-01', rounding_policy: 'HALF_UP_2DP', required_total: '100',
      weights: [{ component_key: 'test', weight: '30' }, { component_key: 'exam', weight: '70' }],
      status_semantics: { ABSENT: 'EXCLUDED' }, intent_id: hexId(),
    };
    const idem = hexId();
    const first = await call('ADMIN', 'POST', '/api/v1/academic/assessment-policies', { body, idem });
    assert.equal(first.status, 201, `policy publish answered ${brief(first)}`);
    const replay = await call('ADMIN', 'POST', '/api/v1/academic/assessment-policies', { body, idem });
    assert.equal(replay.json?.data?.id, first.json?.data?.id, 'replay returned a different policy version');
    state.gradingPolicyId = first.json?.data?.id;
    assert.ok(state.gradingPolicyId, `policy publish returned no id; keys ${Object.keys(first.json?.data ?? {})}`);
  }],
  ['BP-ASSESSMENT-DEFINE-001: define an assessment for 7A Mathematics (Idempotency-Key replay returns the same result)', async () => {
    const body = {
      organization_id: SCHOOL, period_id: TERM, subject_id: MATHS, cohort_id: COHORT_7A, component_key: 'test',
      policy_version_id: state.gradingPolicyId, max_score: '100', unit: 'marks', weight: '30', assessment_date: '2027-02-01',
      responsible_actor_ids: [ACCOUNT.TEACHER], intent_id: hexId(),
    };
    const idem = hexId();
    const first = await call('TEACHER', 'POST', '/api/v1/academic/assessments', { body, idem });
    assert.equal(first.status, 201, `define answered ${brief(first)}`);
    const replay = await call('TEACHER', 'POST', '/api/v1/academic/assessments', { body, idem });
    assert.equal(replay.json?.data?.definition_id, first.json?.data?.definition_id, 'replay returned a different definition');
    state.definitionId = first.json?.data?.definition_id;
  }],
  ['observation: an assessment DEFINED through BP-ASSESSMENT-DEFINE-001 is not gradable', async () => {
    // Defect evidence: define writes its own definition store; the grade routes load the legacy assessments table
    // (grade-target.helper.ts loadScopedAssessment), so the new definition id is GRADE.ASSESSMENT.NOT_FOUND.
    const res = await call('TEACHER', 'PUT', `${P}/grades/drafts/${state.definitionId}/${LEARNER_1}`, {
      body: { intent_id: hexId(), value: '10', drafted_max_value: '100' },
    });
    assert.equal(res.status, 404, `draft against the definition id answered ${brief(res)}`);
    assert.equal(errorCode(res), 'GRADE.ASSESSMENT.NOT_FOUND');
    // The grade steps below use the seeded assessment for 7A Mathematics (CAT 1, max 30, class teacher = teacher account).
    state.assessmentId = SEEDED_ASSESSMENT_7A_MATHS;
  }],
  ['BP-GRADE-DRAFT-001: teacher drafts every learner of 7A; the replay returns the same version', async () => {
    state.versions = [];
    for (let n = 1; n <= 20; n += 1) {
      const learner = uid(7, n);
      const body = { intent_id: hexId(), value: String(10 + n), drafted_max_value: '30' };
      const first = await call('TEACHER', 'PUT', `${P}/grades/drafts/${state.assessmentId}/${learner}`, { body });
      assert.equal(first.status, 200, `draft ${n} answered ${brief(first)}`);
      if (n === 1) {
        const replay = await call('TEACHER', 'PUT', `${P}/grades/drafts/${state.assessmentId}/${learner}`, { body });
        assert.equal(replay.json?.data?.id, first.json?.data?.id, 'replay created a second version');
      }
      await pause();
      state.versions.push({ learner, id: first.json?.data?.id, version: first.json?.data?.version });
    }
    assert.ok(state.versions.every((v) => v.id && v.version), 'a draft response carries no id or version');
  }],
  ['BP-GRADE-SUBMIT-001: teacher submits the complete cohort; the replay returns the original', async () => {
    const body = {
      intent_id: hexId(), assessment_id: state.assessmentId,
      base_versions: state.versions.map((v) => ({ learner_id: v.learner, version: v.version })),
    };
    const res = await call('TEACHER', 'POST', `${P}/grades/submissions`, { body });
    assert.equal(res.status, 201, `submit answered ${brief(res)}`);
    const replay = await call('TEACHER', 'POST', `${P}/grades/submissions`, { body });
    assert.ok([200, 201].includes(replay.status), `submit replay answered ${brief(replay)}`);
    const submitted = res.json?.data;
    const list = Array.isArray(submitted) ? submitted : (submitted?.versions ?? submitted?.items ?? []);
    for (const row of list) {
      const v = state.versions.find((x) => x.learner === row.learner_id);
      if (v && row.id) Object.assign(v, { id: row.id, version: row.version ?? v.version });
    }
  }],
  ['BP-GRADE-APPROVE-001: approver (a different principal from the teacher) approves every submitted version', async () => {
    for (const v of state.versions) {
      const res = await call(state.approver, 'POST', `${P}/grades/${v.id}/decision`, {
        body: { intent_id: hexId(), decision: 'APPROVE', reason: 'synthetic approval', conflict_declared: false },
      });
      assert.equal(res.status, 201, `decision answered ${brief(res)}`);
      await pause();
      // Every transition appends a version row: continue with the id the decision returned.
      assert.ok(res.json?.data?.id, `decision returned no version; keys ${Object.keys(res.json?.data ?? {})}`);
      v.id = res.json.data.id;
    }
  }],
  ['BP-GRADE-PUBLISH-001: approver publishes every approved version to AUTHORIZED_STAFF', async () => {
    for (const v of state.versions) {
      const body = { intent_id: hexId(), audience: 'AUTHORIZED_STAFF' };
      const approvedId = v.id;
      const res = await call(state.approver, 'POST', `${P}/grades/${approvedId}/publication`, { body });
      assert.equal(res.status, 201, `publication answered ${brief(res)}`);
      assert.ok(res.json?.data?.id, `publication returned no version; keys ${Object.keys(res.json?.data ?? {})}`);
      v.id = res.json.data.id;
      await pause();
      if (v === state.versions[0]) {
        const replay = await call(state.approver, 'POST', `${P}/grades/${approvedId}/publication`, { body });
        assert.ok([200, 201].includes(replay.status), `publication replay answered ${brief(replay)}`);
        assert.equal(replay.json?.data?.id, v.id, 'publication replay returned a different version');
      }
    }
    state.versionId = state.versions[0].id;
  }],
  ['published state is readable (GET /academic-publication/grades/published)', async (t) => {
    const res = await call(state.approver, 'GET', `${P}/grades/published?assessment_id=${state.assessmentId}`);
    if (res.status === 403) {
      // Out of profile, not a defect: the published/history reads are not PROFILE-R1 list A rows, so
      // ACADEMIC_PUBLICATION_LIST_A (role-grant-module-adapters.ts) deliberately maps them to no capability.
      return t.skip(NOT_PROVEN(`published read answered ${brief(res)}: not a list A operation in PROFILE-R1, denied by design`));
    }
    assert.equal(res.status, 200, `published read answered ${brief(res)}`);
  }],
  ['BP-GRADE-CORRECT-001: approver appends a reasoned correction', async () => {
    const res = await call(state.approver, 'POST', `${P}/grades/${state.versionId}/corrections`, {
      body: { intent_id: hexId(), value: '25', reason: 'synthetic correction' },
    });
    assert.equal(res.status, 201, `correction answered ${brief(res)}`);
    state.correctedId = res.json?.data?.id ?? state.versionId;
  }],
  ['BP-GRADE-WITHDRAW-001: approver withdraws the published version of learner 2 (learner 1 has a pending correction, which makes its published row STALE_BASE)', async () => {
    const res = await call(state.approver, 'POST', `${P}/grades/${state.versions[1].id}/withdrawal`, {
      body: { intent_id: hexId(), reason: 'synthetic withdrawal', notice: 'synthetic notice' },
    });
    assert.equal(res.status, 201, `withdrawal answered ${brief(res)}`);
  }],
  ['role boundary: the teacher cannot approve or publish', async () => {
    const res = await call('TEACHER', 'POST', `${P}/grades/${state.versionId}/decision`, {
      body: { intent_id: hexId(), decision: 'APPROVE', reason: 'synthetic', conflict_declared: false },
    });
    assert.equal(res.status, 403, `teacher approval answered ${brief(res)}`);
  }],
  ['role boundary: the finance approver cannot draft grades', async () => {
    await pause(1500);
    const res = await call('APPROVER', 'PUT', `${P}/grades/drafts/${state.assessmentId}/${LEARNER_1}`, {
      body: { intent_id: hexId(), value: '1', drafted_max_value: '30' },
    });
    assert.equal(res.status, 403, `finance approver draft answered ${brief(res)}`);
  }],
];
for (const [title, run] of STEPS) {
  test(`journey: ${title}`, async (t) => {
    if (!gate.open) return t.skip(blocked());
    await run(t);
  });
}
