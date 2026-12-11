// Seeds the synthetic principals the FIRST_SCHOOL_PORTAL_V1 list A Playwright journeys need on the local
// staging stack (deploy/selfhost/docker-compose.staging.yml), AFTER seed.sh:
//
//   - a dedicated school administrator ("step-up principal", synthetic.stepup@example.org) that comes into
//     existence ONLY through the product path, exactly as staging-proofs/bff-invitation.test.mjs proves it for an
//     invitee: the operator issues the administrator invitation (FR-020 refuses one to an existing account, so
//     no SQL pre-creates it), the invitation mail is read from the local mail sink, the setup ceremony creates the
//     account and sets its password, the principal signs in and accepts (live school_administrator grant), then
//     enrols ONE provider TOTP factor; plus a grant-less synthetic staff member it grants and revokes
//     (seed/e2e-principals.sql);
//   - one enrolled TOTP factor for seed.sh's platform operator (its live PLATFORM grant comes from seed.sh);
//   - one enrolled TOTP factor for seed.sh's shared school administrator (synthetic.admin@example.org, in the
//     MFA-required population, so the admin journeys must answer the sign-in challenge);
//   - the school role grants of seed.sh's teacher (teacher), finance preparer (finance_preparer) and finance
//     approver (finance_approver), issued by the step-up principal through POST /api/v1/access/role-grants after a
//     ROLE_GRANT step-up (never SQL); a grant already live (GET /api/v1/access/role-grants) is skipped;
//   - the school's obligations (invoices), issued by that finance preparer from the seeded published fee-policy
//     version through POST /api/v1/finance/obligation-batches (never SQL), unless an issued invoice already exists;
//     a server refusal leaves only the statement fixture missing;
//   - OPT-IN ONLY (E2E_SIGN_SYNTHETIC_ASSESSMENT_POLICY=true): one SIGNED synthetic assessment publication policy
//     for the seeded school, created and signed by that step-up principal through
//     POST /api/v1/academic-publication/policy/drafts and POST /api/v1/academic-publication/policy/drafts/:id/sign
//     (never SQL). Without the opt-in every grade journey of list A is refused ACADEMIC.POLICY.NOT_SIGNED, because
//     a real policy's content is a school decision this seed must not invent; what it does sign is the smallest
//     content the v1 contract accepts, labelled "SYNTHETIC STAGING POLICY - not a school decision" (see
//     signSyntheticPolicy). A signed version already present is skipped, so a rerun never signs twice.
//   - the P3 guardian and payer principals (docs/product/release-profiles/P3_GUARDIAN_STUDENT_PAYER_MATRIX.md,
//     "Ordered build plan" step 9): TWO accounts created by seed/e2e-principals.sql as TEST DATA ONLY (the
//     guardian invitation ceremony is unbuilt, Q-08), each with a TOTP factor enrolled here and its secret written
//     only to the accounts file. The guardian then gets the LEGACY guardian -> student binding through
//     POST /guardians/link (the shape its dashboard reads still expect: matrix G-05), and ONE live
//     learner_relationships row each for the same seeded learner of leaf school A - purpose guardian for
//     synthetic.guardian@example.org, purpose payer (never guardian) for synthetic.payer@example.org - through
//     POST /api/v1/relationships as seed.sh's school administrator, the same route the backend uses. No
//     relationship or legacy link is ever written by SQL, and a refusal is logged and left missing rather than
//     repaired. The sibling-leaf learner and the cross-tenant learner that seed/e2e-principals.sql also seeds stay
//     unlinked, so a journey that reaches one has failed.
//   - the P3 learner principal (matrix "Ordered build plan" step 8, S-01/S-02): ONE account,
//     synthetic.learner@example.org, created by seed/e2e-principals.sql as TEST DATA ONLY (Q-07 delegates the
//     age/shared-device policy out of this build, and the learner invitation ceremony is unbuilt), bound to
//     seed.sh's first learner of leaf school A exactly as the backend resolves learner identity -
//     `students.profile_id = <that auth user id>` - and to nothing else. It holds one TOTP factor enrolled here
//     (a `student` label is outside the MFA-required population, so its sign-in stays password-only, exactly
//     like the guardian's and payer's), a leaf-scoped `student` label that grants no authority of its own, and
//     NO learner_relationships row: its attendance and fee reads are its own record, not a delegation. Nothing
//     here makes it a guardian, a payer or staff.
//
// Order, so that a failure leaves as little unrecoverable state as possible: every precondition first (accounts
// file, SQL refusals, grant targets present, mail sink, operator and administrator sign-in), then the operator's
// factor (the invitation endpoint requires an aal2, recently re-authenticated operator, so this one factor cannot
// come later), then the invitation, setup and acceptance, then the administrator's, step-up principal's, grade
// approver's, guardian's and payer's factors, then ONE write of the accounts file, and only then the role grants
// (they need the step-up principal's factor for the ROLE_GRANT step-up), the opt-in synthetic policy signature,
// the obligation batch and the P3 relationships (the last needs the administrator's aal2 proof). No auth state is
// ever changed by SQL; a stack with an existing factor, step-up account or pending administrator invitation is
// refused (seed a fresh stack), never repaired.
//
// The step-up, grade-approver, guardian and payer passwords and their TOTP secrets go ONLY to the git-ignored
// local accounts file (seed-credentials.local.env, mode 600; BP_SEED_CREDENTIALS names another path), which
// apps/portal/e2e/auth.fixture.ts reads. Nothing here prints an email, a password, a TOTP secret, a code or a
// link token. Rerunning seed.sh rewrites the accounts file, so run this script after it.
//
// It also writes the NON-SECRET seeded values the list A journeys need (ids, names) to the git-ignored
// e2e-fixtures.local.env (BP_E2E_FIXTURES names another path), read by apps/portal/e2e/list-a-gate.ts with a
// process-environment override. That file never holds a credential (see writeFixtures).
//
// Usage (from deploy/selfhost, the staging stack up, seed.sh done):
//   node seed/e2e-principals.mjs
//   E2E_SIGN_SYNTHETIC_ASSESSMENT_POLICY=true node seed/e2e-principals.mjs   # also signs the synthetic policy
// Environment: BP_STAGING_ORIGIN (default https://bp-staging.localhost:18443), BP_SEED_CREDENTIALS,
// BP_BACKEND_CONTAINER, BP_INVITATION_CAPTURE_FILE, BP_DB_CONTAINER (see lib-db.sh), BP_DB_ADMIN,
// E2E_SIGN_SYNTHETIC_ASSESSMENT_POLICY (opt-in, default off; only "true" enables it).
import { spawnSync } from 'node:child_process';
import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { chmodSync, existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { P7_FIXTURE_KEYS, P7_FIXTURE_SQL, readP7Sql } from './e2e-principals-p7.mjs';
import { webSessionClient } from './web-session-client.mjs';

const SELFHOST = join(dirname(fileURLToPath(import.meta.url)), '..');
const ORIGIN = process.env.BP_STAGING_ORIGIN ?? 'https://bp-staging.localhost:18443';
const CREDS = process.env.BP_SEED_CREDENTIALS ?? join(SELFHOST, 'seed-credentials.local.env');
const SQL_FILE = join(SELFHOST, 'seed', 'e2e-principals.sql');
const DB_ADMIN = process.env.BP_DB_ADMIN ?? 'supabase_admin';
const COOKIE = '__Host-bp_session';
// Fixed ids of seed/synthetic-seed.sql (pg_temp.bp_uuid): tenant (1, 1), school (2, 1).
const TENANT_ID = '5e1f0001-0000-4000-8000-000000000001';
const SCHOOL_ID = '5e1f0002-0000-4000-8000-000000000001';
const STEPUP_EMAIL = 'synthetic.stepup@example.org';
// FR-010 separation of duties: a grade correction re-enters approval and the administrator who made it may not decide
// it, so list A needs a second, independent school administrator. Like the step-up principal it comes into existence
// only through the operator's administrator invitation (FR-020 refuses one to an existing account).
const GRADE_APPROVER_EMAIL = 'synthetic.grade-approver@example.org';
// P3 guardian/payer principals (matrix "Ordered build plan" step 9). The accounts are TEST DATA written by
// seed/e2e-principals.sql (the guardian invitation ceremony is unbuilt, Q-08); everything below only links them
// to learners through the product route.
const GUARDIAN_EMAIL = 'synthetic.guardian@example.org';
const PAYER_EMAIL = 'synthetic.payer@example.org';
/**
 * P3 matrix step 8 (S-01/S-02): the synthetic learner principal. Its account is TEST DATA written by
 * seed/e2e-principals.sql, bound to the learner row below through `students.profile_id` - the binding the
 * backend's self reads compare the session subject against (parent-child.guard.ts isStudentSelf,
 * finance-student-record.guard.ts). Q-07 (2026-11-24) delegates the age/shared-device policy, so this is a
 * local-staging principal only and never a release-path ceremony.
 */
const LEARNER_EMAIL = 'synthetic.learner@example.org';
/** seed/synthetic-seed.sql's first learner ("SYN-0001", leaf school A) - the one learner both relationships name. */
const P3_LEARNER_ID = '5e1f0007-0000-4000-8000-000000000001';
/** The fixture lies outside seed/synthetic-seed.sql's kinds (1-21), so it has its own translator. */
const p3Uuid = (kind, n) =>
  `5e1f${kind.toString(16).padStart(4, '0')}-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
/** e2e-principals.sql kinds 22-27: the sibling leaf school of the synthetic tenant and its one learner. */
const SIBLING_LEAF_SCHOOL_ID = p3Uuid(22, 1);
const SIBLING_LEAF_LEARNER_ID = p3Uuid(26, 1);
/** e2e-principals.sql kinds 28-35: a second tenant with one learner - a stranger to this tenant. */
const OTHER_TENANT_ID = p3Uuid(28, 1);
const CROSS_TENANT_LEARNER_ID = p3Uuid(34, 1);
/** Profile ids of the three P3 principals (kind 13, n = 8, 9 and 10), the party a relationship names. */
const GUARDIAN_PRINCIPAL_ID = p3Uuid(13, 8);
const PAYER_PRINCIPAL_ID = p3Uuid(13, 9);
/** e2e-principals.sql kind 13, n = 10: the learner principal `students.profile_id` is bound to (S-01/S-02). */
const LEARNER_PRINCIPAL_ID = p3Uuid(13, 10);
/**
 * e2e-principals.sql kind 36: the guardian RECORD bound to the guardian account. The relationship's party is the
 * principal (the target model); this record exists only because two disclosure paths still read the legacy
 * binding first (matrix G-05, ParentChildGuard.isParentLinkedToStudent) and their refusal would hide the learner
 * from the guardian's own dashboard. The payer has none: P-02 is the payer who is not a guardian.
 */
const GUARDIAN_RECORD_ID = p3Uuid(36, 1);
/**
 * The opaque proof reference recorded on each synthetic relationship. There IS no guardianship or payer proof
 * (a real one is a school and counsel decision this seed must not invent), so the reference says so; the DTO
 * only requires an opaque reference and this one can never be mistaken for evidence.
 */
const SYNTHETIC_RELATIONSHIP_PROOF = 'synthetic:e2e-p3-seed-not-a-proof';
const FIXTURES = process.env.BP_E2E_FIXTURES ?? join(SELFHOST, 'e2e-fixtures.local.env');
// Released copy of the setup ceremony success body (backend ceremony-catalogue).
const LINK_COMPLETED = 'Your password is set. Sign in with your new password.';
// The school role grants the list A teacher and finance journeys need (OWNER-GRANT-001: a school administrator of
// the school grants teacher and finance roles; backend/src/auth/role-grants/first-school-role.catalogue.ts
// ROLE_GRANTORS). Principals are seed.sh's accounts (synthetic-seed.sql profiles pg_temp.bp_uuid(13, 3..5)).
// Preparer and approver are different people (ROLE_DUTY_CONFLICTS), so each holds exactly one finance role.
const SCHOOL_GRANTS = [
  { label: 'teacher', principalId: '5e1f000d-0000-4000-8000-000000000003', role: 'teacher' },
  { label: 'finance preparer', principalId: '5e1f000d-0000-4000-8000-000000000004', role: 'finance_preparer' },
  { label: 'finance approver', principalId: '5e1f000d-0000-4000-8000-000000000005', role: 'finance_approver' },
];
// The one published fee-policy version of seed/synthetic-seed.sql (pg_temp.bp_uuid(11, 1)), from which the finance
// preparer issues the school's obligations (invoices) through the product route.
const FEE_POLICY_VERSION_ID = '5e1f000b-0000-4000-8000-000000000001';

const log = (line) => process.stderr.write(`${new Date().toISOString()} e2e-principals: ${line}\n`);
/** Set once the first factor is enrolled: from then on a failure leaves a factor whose secret nobody holds. */
let factorEnrolled = false;
/** Set once the accounts file holds every enrolled secret: a later failure strands no factor. */
let secretsSaved = false;
function fail(line) {
  log(line);
  if (factorEnrolled && !secretsSaved) log('a factor was already enrolled and its secret was not recorded; seed a fresh stack before rerunning');
  if (secretsSaved) log('the enrolled factors are recorded in the accounts file; the steps after them did not complete');
  process.exit(1);
}

// ---- local accounts file ---------------------------------------------------------------------------------

function readCredentials() {
  if (!existsSync(CREDS)) fail('the local accounts file is missing; run seed.sh first');
  const values = new Map();
  for (const line of readFileSync(CREDS, 'utf8').split('\n')) {
    if (line.startsWith('#') || !line.includes('=')) continue;
    const at = line.indexOf('=');
    values.set(line.slice(0, at).trim(), line.slice(at + 1).trim());
  }
  return values;
}

const HEADER = '# E2E principals (seed/e2e-principals.mjs); never commit or share.';

/** Replaces this script's keys in the accounts file atomically; the file stays mode 600. */
function writeCredentials(entries) {
  const keys = new Set(Object.keys(entries));
  const kept = readFileSync(CREDS, 'utf8')
    .split('\n')
    .filter((line) => line !== '' && line !== HEADER && !keys.has(line.slice(0, line.indexOf('=')).trim()));
  const added = Object.entries(entries).map(([key, value]) => `${key}=${value}`);
  const tmp = `${CREDS}.${process.pid}.tmp`;
  writeFileSync(tmp, `${[...kept, HEADER, ...added].join('\n')}\n`, {
    mode: 0o600,
    flag: 'wx',
  });
  chmodSync(tmp, 0o600);
  renameSync(tmp, CREDS);
}

// ---- list A fixture values (non-secret) ---------------------------------------------------------------------

// The NON-SECRET seeded values the list A journeys read (apps/portal/e2e/list-a-fixtures.ts), each read back
// from an existing synthetic row of seed/synthetic-seed.sql (pg_temp.bp_uuid(kind, n) ids) or
// seed/e2e-principals.sql, and only while that row still fits its journey (a consumed row is left out, so the
// journey reports it missing instead of failing on stale state). Only these keys are ever written: never an email,
// a password or a secret.
//   E2E_ROSTER_PERIOD / E2E_ROSTER_CLASS  the current academic year (3, 1) and its class section (6, 1)
//                                         "Synthetic Grade 7 A" (grade level set), as /students/roster-batch lists them
//   E2E_WITHDRAW_ENROLMENT_ID             learner 60's still-enrolled enrolment (8, 60), class section C, so the
//                                         withdrawal never shrinks the class A roster the other journeys use
//   E2E_TEACHER_GRADE_ASSESSMENT_ID       the first class 7B assessment of synthetic-seed.sql, in the fixed order
//                                         (21, 7) Mathematics CAT 1, (21, 9) English CAT 1, (21, 11) Kiswahili CAT 1,
//                                         (21, 8), (21, 10), (21, 12) End-Term Exams, that is taught by the seeded
//                                         teacher (class_subjects), has max >= 1 and has no grade version yet. A grades
//                                         run consumes one (it writes grade versions), so a reseed after a run names
//                                         the next one instead of leaving the journey undeclared; a reseed with no run
//                                         in between names the same one (run 5b, docs/evidence)
//   E2E_GRADE_ASSESSMENT_ID / _NAME       the SAME assessment and its name: the grade review journey consumes the
//                                         teacher journey's submission (both run serially in list-a-grades.spec.ts,
//                                         teacher first), so the review never needs pre-seeded grade versions
//   E2E_GRADE_CORRECT_LEARNER_ID /        the two lowest student ids on that assessment's roster (enrolled learners of
//   E2E_GRADE_WITHDRAW_LEARNER_ID         class 7B, the backend's grade-target roster rule), one each
//   E2E_SESSION_TARGET_NAME               the seeded teacher's profile name (13, 3), the staff lookup's display_name
//   E2E_PLATFORM_GRANTEE_ID               the grant-less synthetic grantee (13, 7) of e2e-principals.sql, active and
//                                         holding no live PLATFORM grant (never the operator)
//   E2E_STATEMENT_ADMISSION_NUMBER        the lowest admission number of a still-enrolled learner of the school
//                                         (never learner 60, whom the withdrawal journey withdraws) holding an issued,
//                                         owing invoice; the invoices come only from the preparer's obligation batch
//                                         (POST /api/v1/finance/obligation-batches, BP-INVOICE-ISSUE-001), see
//                                         issueObligations. Absent when that route refused.
//   E2E_GUARDIAN_LEARNER_ID               the learner of the live GUARDIAN relationship of
//                                         synthetic.guardian@example.org (P3 G-04/G-06), present only while that
//                                         relationship is live at the learner's own leaf school
//   E2E_PAYER_LEARNER_ID                  the learner of the live PAYER relationship of synthetic.payer@example.org
//                                         (P3 P-02), present only while that relationship is live AND the learner
//                                         holds an issued, owing invoice (the delegated obligation the journey reads)
//   E2E_SIBLING_LEAF_LEARNER_ID           the enrolled learner of the SECOND leaf school of the same tenant: no
//                                         relationship is filed there, so a guardian who reaches this learner has
//                                         crossed the sibling-leaf boundary (matrix rule R14)
//   E2E_CROSS_TENANT_LEARNER_ID           the enrolled learner of the SECOND tenant: no relationship and no
//                                         membership exist there, so a guardian who reaches this learner has
//                                         crossed a tenant boundary
// Left out (it needs state this seed must not invent): E2E_OPS_SIGNAL_JOURNEY (an APPROVED signal inventory: the
// route POST /api/v1/ops/signal-inventories exists, but its content - journey, signal, retention class and days,
// alert owner, runbook - is an owner decision no spec settles). The grade journeys also need the school's SIGNED
// assessment publication policy; a real one is a school decision, so this seed signs only the OPT-IN synthetic
// policy (signSyntheticPolicy, E2E_SIGN_SYNTHETIC_ASSESSMENT_POLICY=true, content labelled synthetic).
const FIXTURE_KEYS = [
  'E2E_ROSTER_PERIOD',
  'E2E_ROSTER_CLASS',
  'E2E_WITHDRAW_ENROLMENT_ID',
  'E2E_TEACHER_GRADE_ASSESSMENT_ID',
  'E2E_GRADE_ASSESSMENT_ID',
  'E2E_GRADE_ASSESSMENT_NAME',
  'E2E_GRADE_CORRECT_LEARNER_ID',
  'E2E_GRADE_WITHDRAW_LEARNER_ID',
  'E2E_SESSION_TARGET_NAME',
  'E2E_PLATFORM_GRANTEE_ID',
  'E2E_STATEMENT_ADMISSION_NUMBER',
  'E2E_STUDENT_LEARNER_ID',
  'E2E_GUARDIAN_LEARNER_ID',
  'E2E_PAYER_LEARNER_ID',
  'E2E_SIBLING_LEAF_LEARNER_ID',
  'E2E_CROSS_TENANT_LEARNER_ID',
  // P7 full-platform journeys (seed/e2e-principals-p7.mjs): admissions application, report card learner/term, dormitory, message.
  ...P7_FIXTURE_KEYS,
];
const FIXTURE_SQL = `
WITH ids AS (
  SELECT '${TENANT_ID}'::uuid AS t, '${SCHOOL_ID}'::uuid AS s,
         '5e1f0003-0000-4000-8000-000000000001'::uuid AS year_id,
         '5e1f0006-0000-4000-8000-000000000001'::uuid AS section_id,
         '5e1f0008-0000-4000-8000-00000000003c'::uuid AS enrolment_id,
         ARRAY['5e1f0015-0000-4000-8000-000000000007', '5e1f0015-0000-4000-8000-000000000009',
               '5e1f0015-0000-4000-8000-00000000000b', '5e1f0015-0000-4000-8000-000000000008',
               '5e1f0015-0000-4000-8000-00000000000a', '5e1f0015-0000-4000-8000-00000000000c']::uuid[] AS assessment_ids,
         '5e1f000d-0000-4000-8000-000000000003'::uuid AS teacher_id,
         '5e1f000d-0000-4000-8000-000000000007'::uuid AS grantee_id
),
grade_assessment AS (
  SELECT a.id, a.name, a.class_section_id AS class_id FROM ids JOIN public.assessments a
    ON a.id = ANY (ids.assessment_ids) AND a.tenant_id = ids.t AND a.organization_id = ids.s AND a.deleted_at IS NULL
   AND a.max_marks_exact >= 1
   WHERE EXISTS (SELECT 1 FROM public.class_subjects cs JOIN public.class_sections sec
                   ON sec.id = cs.class_section_id AND sec.tenant_id = ids.t
                  WHERE cs.tenant_id = ids.t AND cs.subject_id = a.subject_id AND cs.teacher_id = ids.teacher_id
                    AND sec.class_id = a.class_section_id)
     AND NOT EXISTS (SELECT 1 FROM public.grade_versions g
                      WHERE g.tenant_id = ids.t AND g.organization_id = ids.s AND g.assessment_id = a.id)
   ORDER BY array_position(ids.assessment_ids, a.id)
   LIMIT 1
),
grade_learners AS (
  SELECT r.student_id, row_number() OVER (ORDER BY r.student_id) AS n FROM (
    SELECT DISTINCT e.student_id FROM ids CROSS JOIN grade_assessment ga
      JOIN public.student_enrollments e ON e.tenant_id = ids.t AND e.status = 'enrolled' AND e.deleted_at IS NULL
       AND (e.class_section_id = ga.class_id
            OR EXISTS (SELECT 1 FROM public.class_sections sec
                        WHERE sec.id = e.class_section_id AND sec.tenant_id = ids.t AND sec.class_id = ga.class_id))
      JOIN public.students st ON st.id = e.student_id AND st.tenant_id = ids.t AND st.organization_id = ids.s
       AND st.deleted_at IS NULL
  ) r
)
SELECT 'E2E_ROSTER_PERIOD=' || y.name FROM ids JOIN public.academic_years y
  ON y.id = ids.year_id AND y.tenant_id = ids.t AND y.is_current
UNION ALL
SELECT 'E2E_ROSTER_CLASS=' || cs.name FROM ids JOIN public.class_sections cs
  ON cs.id = ids.section_id AND cs.tenant_id = ids.t AND cs.academic_year_id = ids.year_id
 AND cs.grade_level_id IS NOT NULL AND cs.is_active
UNION ALL
SELECT 'E2E_WITHDRAW_ENROLMENT_ID=' || e.id FROM ids JOIN public.student_enrollments e
  ON e.id = ids.enrolment_id AND e.tenant_id = ids.t AND e.status = 'enrolled' AND e.deleted_at IS NULL
 JOIN public.students st ON st.id = e.student_id AND st.tenant_id = ids.t AND st.organization_id = ids.s
 AND st.deleted_at IS NULL
UNION ALL
SELECT 'E2E_TEACHER_GRADE_ASSESSMENT_ID=' || ga.id FROM grade_assessment ga
UNION ALL
SELECT 'E2E_GRADE_ASSESSMENT_ID=' || ga.id FROM grade_assessment ga
UNION ALL
SELECT 'E2E_GRADE_ASSESSMENT_NAME=' || ga.name FROM grade_assessment ga
UNION ALL
SELECT 'E2E_GRADE_CORRECT_LEARNER_ID=' || gl.student_id FROM grade_learners gl
 WHERE gl.n = 1 AND (SELECT count(*) FROM grade_learners) >= 2
UNION ALL
SELECT 'E2E_GRADE_WITHDRAW_LEARNER_ID=' || gl.student_id FROM grade_learners gl WHERE gl.n = 2
UNION ALL
SELECT 'E2E_SESSION_TARGET_NAME=' || p.full_name FROM ids JOIN public.profiles p
  ON p.id = ids.teacher_id AND p.tenant_id = ids.t AND p.school_id = ids.s AND p.status = 'active'
 AND p.archived_at IS NULL
UNION ALL
SELECT 'E2E_PLATFORM_GRANTEE_ID=' || p.id FROM ids JOIN public.profiles p
  ON p.id = ids.grantee_id AND p.tenant_id = ids.t AND p.status = 'active' AND p.archived_at IS NULL
 WHERE NOT EXISTS (SELECT 1 FROM public.access_grants g
                    WHERE g.principal_id = p.id AND g.scope_kind = 'PLATFORM' AND g.status = 'ACTIVE'
                      AND (g.effective_to IS NULL OR g.effective_to > now())
                      -- A PLATFORM grant is revoked by a platform_grant_revocations fact and its row is never
                      -- rewritten (backend platform-grant-revoke.helper.ts; livePlatformRoleGrants honours it), so a
                      -- grant the operator journey issued and revoked is not live and the grantee fits a rerun.
                      AND NOT EXISTS (SELECT 1 FROM public.platform_grant_revocations r WHERE r.grant_id = g.id))
UNION ALL
(SELECT 'E2E_STATEMENT_ADMISSION_NUMBER=' || st.admission_number FROM ids JOIN public.students st
   ON st.tenant_id = ids.t AND st.organization_id = ids.s AND st.deleted_at IS NULL
  WHERE EXISTS (SELECT 1 FROM public.student_enrollments e
                 WHERE e.student_id = st.id AND e.tenant_id = ids.t AND e.status = 'enrolled' AND e.deleted_at IS NULL
                   AND e.id <> ids.enrolment_id)
    AND EXISTS (SELECT 1 FROM public.invoices i
                 WHERE i.tenant_id = ids.t AND i.organization_id = ids.s AND i.student_id = st.id
                   AND i.deleted_at IS NULL AND i.status = 'pending' AND i.issued_date IS NOT NULL
                   AND COALESCE(i.balance, i.total_amount) > 0)
  ORDER BY st.admission_number LIMIT 1)
UNION ALL
-- P3 S-01/S-02: the learner the learner principal resolves to - students.profile_id, inside leaf school A
-- of the synthetic tenant, alive and enrolled. Nothing else may be bound to that principal (the seed's closing
-- checks prove it), so this value is the ONE learner a self read can return.
(SELECT 'E2E_STUDENT_LEARNER_ID=' || st.id FROM ids JOIN public.students st
   ON st.tenant_id = ids.t AND st.organization_id = ids.s AND st.deleted_at IS NULL
  AND st.profile_id = '${LEARNER_PRINCIPAL_ID}'::uuid
  WHERE EXISTS (SELECT 1 FROM public.student_enrollments e
                 WHERE e.student_id = st.id AND e.tenant_id = ids.t AND e.status = 'enrolled'
                   AND e.deleted_at IS NULL)
  ORDER BY st.id LIMIT 1)
UNION ALL
-- P3 G-04/G-06: the guardian's ONE live relationship, which exists only after the product route accepted it.
(SELECT 'E2E_GUARDIAN_LEARNER_ID=' || r.learner_id FROM ids JOIN public.learner_relationships r
   ON r.tenant_id = ids.t AND r.organization_id = ids.s AND r.party_type = 'principal'
  AND r.party_id = '${GUARDIAN_PRINCIPAL_ID}'::uuid AND r.purpose = 'guardian'
  AND r.state IN ('active', 'narrowed') AND r.effective_from <= now()
  AND (r.effective_to IS NULL OR r.effective_to > now())
  WHERE EXISTS (SELECT 1 FROM public.students st
                 WHERE st.id = r.learner_id AND st.tenant_id = ids.t AND st.organization_id = ids.s
                   AND st.deleted_at IS NULL)
  ORDER BY r.learner_id LIMIT 1)
UNION ALL
-- P3 P-02: the payer's ONE live relationship, and only while the learner actually holds the delegated obligation
-- (an issued, owing invoice) the payer journey reads.
(SELECT 'E2E_PAYER_LEARNER_ID=' || r.learner_id FROM ids JOIN public.learner_relationships r
   ON r.tenant_id = ids.t AND r.organization_id = ids.s AND r.party_type = 'principal'
  AND r.party_id = '${PAYER_PRINCIPAL_ID}'::uuid AND r.purpose = 'payer'
  AND r.state IN ('active', 'narrowed') AND r.effective_from <= now()
  AND (r.effective_to IS NULL OR r.effective_to > now())
  WHERE EXISTS (SELECT 1 FROM public.students st
                 WHERE st.id = r.learner_id AND st.tenant_id = ids.t AND st.organization_id = ids.s
                   AND st.deleted_at IS NULL)
    AND EXISTS (SELECT 1 FROM public.invoices i
                 WHERE i.tenant_id = ids.t AND i.organization_id = ids.s AND i.student_id = r.learner_id
                   AND i.deleted_at IS NULL AND i.status = 'pending' AND i.issued_date IS NOT NULL
                   AND COALESCE(i.balance, i.total_amount) > 0)
  ORDER BY r.learner_id LIMIT 1)
UNION ALL
-- The two learners NO relationship names: sibling leaf of this tenant, then another tenant entirely.
(SELECT 'E2E_SIBLING_LEAF_LEARNER_ID=' || st.id FROM ids JOIN public.students st
   ON st.id = '${SIBLING_LEAF_LEARNER_ID}'::uuid AND st.tenant_id = ids.t
  AND st.organization_id = '${SIBLING_LEAF_SCHOOL_ID}'::uuid AND st.deleted_at IS NULL)
UNION ALL
(SELECT 'E2E_CROSS_TENANT_LEARNER_ID=' || st.id FROM ids JOIN public.students st
   ON st.id = '${CROSS_TENANT_LEARNER_ID}'::uuid AND st.tenant_id = '${OTHER_TENANT_ID}'::uuid
  AND st.deleted_at IS NULL);
`;

/** Reads the fixture values (read-only) and writes the non-secret fixtures file atomically; returns the keys written. */
function writeFixtures(container) {
  const entries = [];
  const lines = [...psql(container, FIXTURE_SQL).split('\n'), ...psql(container, P7_FIXTURE_SQL(TENANT_ID, SCHOOL_ID)).split('\n')];
  for (const line of lines) {
    const at = line.indexOf('=');
    const key = line.slice(0, at);
    const value = line.slice(at + 1).trim();
    if (at < 1 || !FIXTURE_KEYS.includes(key) || !value || value.includes('\n')) continue;
    entries.push([key, value]);
  }
  // The compose project the stack runs under (a non-secret name), so apps/portal/e2e/list-p3-bff.ts can find this
  // stack's backend container without the runner exporting it. Written only when this run was given one.
  const project = (process.env.COMPOSE_PROJECT_NAME ?? '').trim();
  const projectLine = /^[a-z0-9][a-z0-9_-]*$/.test(project) ? [`COMPOSE_PROJECT_NAME=${project}`] : [];
  const tmp = `${FIXTURES}.${process.pid}.tmp`;
  const header = '# List A seeded values (seed/e2e-principals.mjs). Non-secret ids and names only; never a credential.';
  writeFileSync(tmp, `${[header, ...entries.map(([k, v]) => `${k}=${v}`), ...projectLine].join('\n')}\n`, { mode: 0o644, flag: 'wx' });
  renameSync(tmp, FIXTURES);
  return entries.map(([key]) => key);
}

// ---- database (exec into the db container, as lib-db.sh does) ----------------------------------------------

function dbContainer() {
  if (process.env.BP_DB_CONTAINER) return process.env.BP_DB_CONTAINER;
  const ps = spawnSync('docker', ['compose', 'ps', '-q', 'db'], { cwd: SELFHOST, encoding: 'utf8' });
  const id = (ps.stdout ?? '').split('\n')[0].trim();
  if (ps.status !== 0 || !id) fail('no database container: compose service db is not running (docker compose up -d db)');
  return id;
}

function psql(container, input, args = []) {
  const res = spawnSync('docker', ['exec', '-i', container, 'psql', '-X', '-q', '-A', '-t', '-v', 'ON_ERROR_STOP=1', '-U', DB_ADMIN, '-d', 'postgres', ...args], {
    input,
    encoding: 'utf8',
  });
  if (res.status !== 0) {
    // Only the ERROR lines: psql's LINE context echoes the statement text.
    for (const line of (res.stderr ?? '').split('\n')) if (line.includes('ERROR:')) log(line.replace(/LINE \d+:.*/, ''));
    fail('a database step failed and was rolled back; nothing was written to the accounts file');
  }
  return res.stdout.trim();
}

/** Live school_administrator grants of one invited account (no revocation fact, inside its window). Read-only. */
function liveAdminGrants(container, email = STEPUP_EMAIL) {
  return Number(
    psql(
      container,
      `SELECT count(*) FROM public.access_grants g JOIN auth.users u ON u.id = g.principal_id
        WHERE lower(u.email) = '${email}' AND g.role = 'school_administrator'
         AND g.status = 'ACTIVE' AND g.effective_from <= now() AND (g.effective_to IS NULL OR g.effective_to > now())
         AND NOT EXISTS (SELECT 1 FROM public.access_grant_revocations r WHERE r.grant_id = g.id);`,
    ),
  );
}

/** Precondition (read-only): every grant target is an active profile of the seeded school, so the grant cannot 404. */
function grantTargetsPresent(container) {
  const ids = SCHOOL_GRANTS.map((g) => `'${g.principalId}'::uuid`).join(', ');
  return (
    Number(
      psql(
        container,
        `SELECT count(*) FROM public.profiles p
          WHERE p.id IN (${ids}) AND p.tenant_id = '${TENANT_ID}' AND p.school_id = '${SCHOOL_ID}'
            AND p.status = 'active' AND p.archived_at IS NULL;`,
      ),
    ) === SCHOOL_GRANTS.length
  );
}

/** Precondition (read-only): the seeded fee-policy version is published at the seeded school. */
function feeVersionPublished(container) {
  return (
    Number(
      psql(
        container,
        `SELECT count(*) FROM public.fee_policy_versions v
          WHERE v.id = '${FEE_POLICY_VERSION_ID}' AND v.tenant_id = '${TENANT_ID}'
            AND v.organization_id = '${SCHOOL_ID}' AND v.status = 'published';`,
      ),
    ) === 1
  );
}

// ---- BFF client (same shape as staging-proofs/bff-invitation.test.mjs) -------------------------------------

const origin = new URL(ORIGIN);
const ca = readFileSync(process.env.BP_STAGING_CA ?? join(SELFHOST, 'staging', 'certs', 'ca.pem'));
const sameOrigin = { Origin: ORIGIN, 'Sec-Fetch-Site': 'same-origin', 'Sec-Fetch-Mode': 'cors', 'Sec-Fetch-Dest': 'empty' };

function request(method, path, { headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const req = https.request(
      {
        host: origin.hostname,
        port: origin.port || 443,
        servername: origin.hostname,
        method,
        path,
        ca,
        rejectUnauthorized: true,
        timeout: 20_000,
        lookup: (_h, opts, cb) => (opts?.all ? cb(null, [{ address: '127.0.0.1', family: 4 }]) : cb(null, '127.0.0.1', 4)),
        headers: {
          Accept: 'application/json',
          ...(payload === undefined ? {} : { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }),
          ...headers,
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          let json;
          try {
            json = JSON.parse(Buffer.concat(chunks).toString('utf8') || 'null');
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

const errorCode = (res) => res.json?.error?.code ?? res.json?.code ?? res.json?.data?.code ?? '';
function expectStatus(res, status, what) {
  if (res.status !== status) fail(`${what} answered ${res.status} ${errorCode(res)}`);
}

function base32(text) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const ch of text.replace(/=+$/, '').toUpperCase()) {
    const v = alphabet.indexOf(ch);
    if (v < 0) fail('the enrolment secret is not base32');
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

async function signIn(email, password) {
  const session = webSessionClient(request, sameOrigin, { email });
  const res = await session.request('POST', '/api/v1/auth/web-session/login', { body: { email, password } });
  expectStatus(res, 200, 'login');
  const cookie = (res.headers['set-cookie'] ?? []).find((c) => c.startsWith(`${COOKIE}=`));
  if (!cookie || typeof res.json?.data?.csrfToken !== 'string') fail('login set no session cookie or CSRF value');
  return session;
}

/** Enrols, activates and challenges one TOTP factor; returns the base32 secret (kept in memory only). */
async function enrolTotp(session, password) {
  const enrol = await session.request('POST', '/api/v1/auth/web-session/mfa/enroll', { body: { intent_id: randomUUID() } });
  expectStatus(enrol, 200, 'mfa enroll');
  factorEnrolled = true;
  const { factor_ref: factorRef, otpauth_uri: uri } = enrol.json?.data ?? {};
  const secret = uri ? new URL(uri).searchParams.get('secret') : null;
  if (typeof factorRef !== 'string' || !secret) fail('enrolment returned no factor reference or secret');
  const key = base32(secret);
  const activateStep = currentStep();
  const verify = await session.request('POST', '/api/v1/auth/web-session/mfa/verify', {
    headers: session.write(),
    body: { factor_ref: factorRef, code: totp(key, activateStep) },
  });
  expectStatus(verify, 200, 'mfa verify');
  if (verify.json?.data?.sessions_revoked) {
    const login = await session.request('POST', '/api/v1/auth/web-session/login', { body: { email: session.email, password } });
    expectStatus(login, 200, 'login after factor replacement');
  }
  const challengeStep = await nextStep(activateStep);
  const challenge = await session.request('POST', '/api/v1/auth/web-session/mfa/challenge', {
    headers: session.write(),
    body: { factor_ref: factorRef, code: totp(key, challengeStep) },
  });
  expectStatus(challenge, 200, 'mfa challenge');
  Object.assign(session, { factorRef, key, lastStep: challengeStep });
  return secret;
}

async function elevate(session, purpose, password) {
  const step = await nextStep(session.lastStep);
  session.lastStep = step;
  const res = await session.request('POST', '/api/v1/auth/web-session/elevate', {
    headers: session.write(),
    body: { purpose, password, factor_ref: session.factorRef, code: totp(session.key, step) },
  });
  expectStatus(res, 200, `elevate ${purpose}`);
}


// Local staging delivers invitations to the backend's capture file (INVITATION_CAPTURE_ENABLED, set by
// docker-compose.staging.yml): tenant invitation mail uses the tenant email branch, which stays denied until a signed
// release profile and provider headroom exist (ADR-007). The token is read in-process, never printed.
const CAPTURE_FILE = process.env.BP_INVITATION_CAPTURE_FILE ?? '/tmp/bp-invitations.jsonl';

function backendContainer() {
  if (process.env.BP_BACKEND_CONTAINER) return process.env.BP_BACKEND_CONTAINER;
  const ps = spawnSync('docker', ['compose', 'ps', '-q', 'backend'], { cwd: SELFHOST, encoding: 'utf8' });
  const id = (ps.stdout ?? '').split('\n')[0].trim();
  if (ps.status !== 0 || !id) fail('no backend container: compose service backend is not running');
  return id;
}

async function invitationTokenFor(address, invitationId) {
  const recipientHash = createHash('sha256').update(address.trim().toLowerCase()).digest('hex');
  const container = backendContainer();
  const until = Date.now() + 20_000;
  while (Date.now() < until) {
    const res = spawnSync('docker', ['exec', container, 'cat', CAPTURE_FILE], { encoding: 'utf8' });
    if (res.status === 0) {
      const lines = res.stdout.split('\n').filter(Boolean).reverse();
      for (const line of lines) {
        let row;
        try { row = JSON.parse(line); } catch { continue; }
        if (row.recipient_hash !== recipientHash || row.tenant_id !== TENANT_ID) continue;
        if (invitationId && row.invitation_id !== invitationId) continue;
        if (/^[0-9a-f]{64}$/.test(String(row.token ?? ''))) return row.token;
      }
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return fail('no captured invitation for the step-up principal (is INVITATION_CAPTURE_ENABLED set, as docker-compose.staging.yml does?)');
}

/** The setup ceremony: creates the invited account and sets its password (no account existed at issue time). */
async function completeSetup(token, contactEmail, password) {
  const res = await request('POST', '/api/v1/auth/web-session/setup/complete', {
    headers: sameOrigin,
    body: { token, contact_email: contactEmail, new_password: password, intent_id: randomUUID() },
  });
  expectStatus(res, 200, 'setup complete');
  if (res.json?.data?.message !== LINK_COMPLETED) fail('the setup ceremony answered 200 without its completion message');
}

// ---- school role grants (product route only; never SQL) -----------------------------------------------------

/** The live grants of one principal at the seeded school, read through GET /access/role-grants (status=active). */
async function liveSchoolRoles(session, principalId) {
  const res = await session.request('GET', `/api/v1/access/role-grants?principalId=${principalId}&status=active&limit=100`, {
    headers: { ...sameOrigin, Cookie: session.cookie },
  });
  expectStatus(res, 200, 'role grant list');
  // The envelope may carry the projected { data, meta } page directly or nested under data.
  const page = res.json?.data;
  const items = Array.isArray(page) ? page : page?.data;
  if (!Array.isArray(items)) fail('the role grant list answered 200 without a list');
  return new Set(
    items
      .filter((g) => g?.principal_id === principalId && g?.school_id === SCHOOL_ID && g?.state === 'ACTIVE')
      .map((g) => g.role),
  );
}

/**
 * The step-up principal (live school_administrator, aal2) issues each missing teacher/finance grant through
 * POST /access/role-grants after a ROLE_GRANT step-up, as staging-proofs/bff-invitation.test.mjs has the new
 * administrator act. A grant already live is skipped, so a rerun issues nothing twice. Returns the labels issued.
 */
async function issueSchoolGrants(session, password) {
  const issued = [];
  for (const grant of SCHOOL_GRANTS) {
    if ((await liveSchoolRoles(session, grant.principalId)).has(grant.role)) {
      log(`the ${grant.label} grant is already live; skipped`);
      continue;
    }
    await elevate(session, 'ROLE_GRANT', password);
    const res = await session.request('POST', '/api/v1/access/role-grants', {
      headers: session.write(),
      body: { intent_id: randomUUID(), principal_id: grant.principalId, role: grant.role, organization_id: SCHOOL_ID },
    });
    expectStatus(res, 201, `${grant.label} role grant`);
    const view = res.json?.data ?? res.json;
    if (view?.role !== grant.role || view?.state !== 'ACTIVE') fail(`the ${grant.label} role grant answered 201 without an ACTIVE ${grant.role} grant`);
    if (!(await liveSchoolRoles(session, grant.principalId)).has(grant.role)) fail(`the ${grant.label} grant does not read back live`);
    issued.push(grant.label);
  }
  return issued;
}

// ---- obligations (invoices) issued by the finance preparer (product route only; never SQL) -----------------

/**
 * The finance preparer (password-only; finance_preparer grant from step 6) issues the school's obligations from
 * the seeded published fee-policy version through POST /api/v1/finance/obligation-batches (BP-INVOICE-ISSUE-001,
 * DTO defaults: no term, so year-wide), resuming until no item is pending. A refusal (for example the release
 * admission's 404 RELEASE.OPERATION.DISABLED, or an MFA requirement) is logged and leaves the statement value
 * missing: it is the server's decision, never repaired here. Returns true when the batch completed.
 */
async function issueObligations(email, password) {
  const preparer = await signIn(email, password);
  const idempotent = () => ({ ...preparer.write(), 'Idempotency-Key': randomUUID() });
  const create = await preparer.request('POST', '/api/v1/finance/obligation-batches', {
    headers: idempotent(),
    body: { intent_id: randomUUID(), fee_policy_version_id: FEE_POLICY_VERSION_ID },
  });
  if (create.status !== 201) {
    log(`obligation batch refused: ${create.status} ${errorCode(create)}; E2E_STATEMENT_ADMISSION_NUMBER stays missing`);
    return false;
  }
  let batch = create.json?.data ?? create.json;
  for (let round = 0; round < 50 && batch?.status === 'running' && batch?.counts?.pending > 0; round += 1) {
    const resume = await preparer.request('POST', `/api/v1/finance/obligation-batches/${batch.id}/resume`, {
      headers: idempotent(),
      body: { intent_id: randomUUID() },
    });
    expectStatus(resume, 200, 'obligation batch resume');
    batch = resume.json?.data ?? resume.json;
  }
  const counts = batch?.counts ?? {};
  log(`obligation batch ${batch?.status ?? 'unknown'}: issued ${counts.issued ?? '?'}, refused ${counts.refused ?? '?'}, pending ${counts.pending ?? '?'}`);
  return batch?.status === 'completed';
}

/**
 * Read-only: does the legacy guardian -> student binding exist for the P3 guardian record? The live
 * learner_relationships row is the authority; this link only keeps the paths that still consult the legacy
 * binding (matrix G-05) from refusing the guardian before the live check runs.
 */
function legacyGuardianLinkExists(container) {
  const count = Number(
    psql(
      container,
      `SELECT count(*) FROM public.student_guardians sg
         JOIN public.guardians g ON g.id = sg.guardian_id AND g.tenant_id = sg.tenant_id
        WHERE sg.tenant_id = '${TENANT_ID}' AND sg.student_id = '${P3_LEARNER_ID}'
          AND g.id = '${GUARDIAN_RECORD_ID}' AND g.user_id = '${GUARDIAN_PRINCIPAL_ID}';`,
    ),
  );
  return count >= 1;
}

/**
 * The guardian's LEGACY guardian -> student binding, recorded through POST /guardians/link as the seeded school
 * administrator (the route the portal's guardian screens use; see apps/portal/e2e/seed/seed-data.ts). It is not a
 * relationship and grants nothing on its own: with the live relationship model on, every learner disclosure
 * narrows this link by the live relationship (learnerPathAllowed), so a revoke still removes the learner.
 * A link already present is skipped. Returns true when the link is live.
 */
async function linkGuardianLegacyRecord(session, container) {
  if (legacyGuardianLinkExists(container)) {
    log('the guardian legacy link already exists; skipped');
    return true;
  }
  const res = await session.request('POST', '/api/v1/guardians/link', {
    headers: session.write(),
    body: { student_id: P3_LEARNER_ID, guardian_id: GUARDIAN_RECORD_ID, relationship: 'guardian' },
  });
  if (res.status !== 201) {
    log(`guardian legacy link refused: ${res.status} ${errorCode(res)}; the guardian dashboard reads will be refused (nothing is repaired by SQL)`);
    return false;
  }
  if (!legacyGuardianLinkExists(container)) fail('the guardian legacy link answered 201 but does not read back');
  log('the guardian legacy link to the seeded learner was created through POST /guardians/link');
  return true;
}

// ---- P3 guardian/payer relationships (product route only; never SQL) ---------------------------------------

/**
 * Read-only: is one live relationship for this party and purpose already filed at the seeded leaf school? Live
 * means an open, non-disputed state inside the half-open effective interval (learner-relationship.rules.ts), the
 * same predicate the self-view applies, so a skipped write is a relationship the journeys can actually use.
 */
function liveRelationshipExists(container, partyId, purpose) {
  const count = Number(
    psql(
      container,
      `SELECT count(*) FROM public.learner_relationships r
        WHERE r.tenant_id = '${TENANT_ID}' AND r.organization_id = '${SCHOOL_ID}'
          AND r.party_type = 'principal' AND r.party_id = '${partyId}' AND r.purpose = '${purpose}'
          AND r.state IN ('active', 'narrowed') AND r.effective_from <= now()
          AND (r.effective_to IS NULL OR r.effective_to > now());`,
    ),
  );
  return count >= 1;
}

/**
 * P3 matrix "Ordered build plan" step 9: the guardian's and the payer's ONE relationship each, recorded through
 * POST /api/v1/relationships - the target write the backend itself uses, with the learner, purpose, effective
 * interval and an opaque proof reference. NOT through SQL: learner_relationships is product state, and the seed
 * proves it writes none (e2e-principals.sql's closing checks). The actor is seed.sh's school administrator, whose
 * aal2 proof was just renewed by the caller.
 *
 * The write is deny-by-default: relationship.guardian.write / relationship.payer.write are granted to nobody
 * until OWNER-GRANT-001 is decided (IDENTITY_CAPABILITY_GRANTS is empty) and each purpose's requirement row must
 * be admitted by the release profile. A refusal is the server's decision, so it is logged and the corresponding
 * fixture value stays missing (the journey then reports itself NOT VERIFIED); nothing is repaired here. Returns
 * the labels it created.
 */
async function establishP3Relationships(session, container) {
  const wanted = [
    { label: 'guardian', purpose: 'guardian', partyId: GUARDIAN_PRINCIPAL_ID, email: GUARDIAN_EMAIL },
    { label: 'payer', purpose: 'payer', partyId: PAYER_PRINCIPAL_ID, email: PAYER_EMAIL },
  ];
  const created = [];
  for (const rel of wanted) {
    if (liveRelationshipExists(container, rel.partyId, rel.purpose)) {
      log(`the ${rel.label} relationship of ${rel.email} is already live; skipped`);
      continue;
    }
    const res = await session.request('POST', '/api/v1/relationships', {
      headers: { ...session.write(), 'Idempotency-Key': randomUUID() },
      body: {
        intent_id: randomUUID(),
        learner_id: P3_LEARNER_ID,
        party_type: 'principal',
        party_id: rel.partyId,
        purpose: rel.purpose,
        effective_from: new Date().toISOString(),
        proof_ref: SYNTHETIC_RELATIONSHIP_PROOF,
      },
    });
    if (res.status !== 201) {
      log(
        `${rel.label} relationship refused: ${res.status} ${errorCode(res)}; E2E_${rel.label.toUpperCase()}_LEARNER_ID stays missing ` +
          '(the product route decides; a SQL-written relationship is never substituted)',
      );
      continue;
    }
    if (!liveRelationshipExists(container, rel.partyId, rel.purpose)) {
      fail(`the ${rel.label} relationship answered 201 but does not read back live`);
    }
    log(`the ${rel.label} relationship of ${rel.email} was created through POST /relationships; it reads back live`);
    created.push(rel.label);
  }
  return created;
}

/**
 * Renews the principal's own two-step proof in the current session (a challenge with a fresh code). An enrolment
 * happened earlier in the run, and the aal2 proof it produced expires after 15 minutes; the writer below is a
 * policy-guarded route, so its refusal must not be confused with the capability decision under test.
 */
async function reproveSession(session) {
  if (!session?.factorRef || !session?.key) return;
  const step = await nextStep(session.lastStep);
  const res = await session.request('POST', '/api/v1/auth/web-session/mfa/challenge', {
    headers: session.write(),
    body: { factor_ref: session.factorRef, code: totp(session.key, step) },
  });
  expectStatus(res, 200, 'mfa challenge');
  session.lastStep = step;
}

// ---- synthetic assessment publication policy (opt-in; product routes only, never SQL) -----------------------

// A school's assessment publication policy is the school's own written decision (LB-07 Option A), so this seed
// never invents a real one; without a signed version every dependent grade operation is refused
// ACADEMIC.POLICY.NOT_SIGNED (backend/src/academic-publication/academic-publication-policy.helper.ts). The opt-in
// below exists for LOCAL STAGING ONLY, and every log line that names what it signs carries this label: the row it
// creates is synthetic fixture state, never a school decision.
const SYNTHETIC_POLICY_LABEL = 'SYNTHETIC STAGING POLICY - not a school decision';
// The smallest content the v1 contract accepts (AcademicPublicationPolicyDraftDto: every value explicit, D3/LB-07
// applies no server default). Moderation and appeal cannot be turned on at all in v1 - the contract refuses
// ACADEMIC.POLICY.STAGE_UNAVAILABLE_V1 (O-7) - so the honest synthetic policy is the all-false shape
// GET /api/v1/academic-publication/policy/template prefills. It enables the grade draft and submit stages; it
// enables no moderation or appeal stage, because v1 has none to enable.
const SYNTHETIC_POLICY = Object.freeze({
  moderation_required: false,
  appeal_enabled: false,
  appeal_window_days: null,
  appeal_evidence_minimum: null,
  bulk_attendance_enabled: false,
  bulk_grade_draft_enabled: false,
});

/** The opt-in predicate: only the exact string "true" enables the step, so an empty or other value stays off. */
const syntheticPolicyOptedIn = () => process.env.E2E_SIGN_SYNTHETIC_ASSESSMENT_POLICY === 'true';

/** Precondition (read-only): the seeded school already holds a signed policy version. */
function signedPolicyExists(container) {
  return (
    Number(
      psql(
        container,
        `SELECT count(*) FROM public.academic_publication_policies p
          WHERE p.tenant_id = '${TENANT_ID}' AND p.organization_id = '${SCHOOL_ID}'
            AND p.signed_at IS NOT NULL;`,
      ),
    ) > 0
  );
}

/**
 * The opt-in step, through the product routes only: the step-up principal (live school_administrator, whose
 * closed catalogue grant holds BP-ASSESSMENT-POLICY-001, backend/src/auth/role-grants/first-school-role.catalogue.ts)
 * records the draft with POST /api/v1/academic-publication/policy/drafts and signs it with
 * POST /api/v1/academic-publication/policy/drafts/:id/sign. Neither route asks for a step-up elevation
 * (backend/src/auth/web-credentials/elevation-purpose-routes.ts maps no academic route), so no fresh ROLE_GRANT
 * elevation is spent here. A signed version already present is skipped. Returns the signed version, or null when
 * the step is off or already done.
 */
async function signSyntheticPolicy(session, container) {
  if (!syntheticPolicyOptedIn()) {
    log('E2E_SIGN_SYNTHETIC_ASSESSMENT_POLICY is not true; no synthetic assessment policy signed (grade journeys stay refused ACADEMIC.POLICY.NOT_SIGNED)');
    return null;
  }
  if (signedPolicyExists(container)) {
    log(`${SYNTHETIC_POLICY_LABEL}: a signed version already exists at this school; nothing signed`);
    return null;
  }
  const draft = await session.request('POST', '/api/v1/academic-publication/policy/drafts', {
    headers: session.write(),
    body: SYNTHETIC_POLICY,
  });
  expectStatus(draft, 201, 'synthetic assessment policy draft');
  const unsigned = draft.json?.data ?? draft.json;
  if (typeof unsigned?.id !== 'string' || unsigned?.signed_at !== null || unsigned?.superseded_at !== null) {
    fail('the synthetic assessment policy draft answered 201 without exactly one unsigned version');
  }
  const sign = await session.request('POST', `/api/v1/academic-publication/policy/drafts/${unsigned.id}/sign`, {
    headers: session.write(),
    body: {},
  });
  expectStatus(sign, 201, 'synthetic assessment policy sign');
  const signed = sign.json?.data ?? sign.json;
  if (signed?.id !== unsigned.id || typeof signed?.signed_at !== 'string' || signed?.superseded_at !== null) {
    fail('the synthetic assessment policy sign answered 201 without the same version signed and current');
  }
  // Read back (read-only): the school now holds a signed version, which is what the grade routes load.
  if (!signedPolicyExists(container)) fail('the signed synthetic assessment policy does not read back as signed at this school');
  log(`${SYNTHETIC_POLICY_LABEL}: signed synthetic assessment policy version ${signed.version} through the product routes (v1 moderation/appeal stages stay off)`);
  return signed;
}

// ---- steps 6-8, shared by a full run and BP_SEED_RESUME=grants ----------------------------------------------

/**
 * Factor challenge for an account whose single TOTP factor was enrolled by an earlier run of this script (resume
 * only). The factor reference is read from the product route; the secret stays in memory and nothing is printed.
 */
async function challengeEnrolled(session, secret) {
  const res = await session.request('GET', '/api/v1/auth/web-session/mfa/factors');
  expectStatus(res, 200, 'mfa factors');
  const list = res.json?.data ?? res.json;
  const refs = Array.isArray(list) ? list.map((f) => f?.factor_ref).filter((r) => typeof r === 'string') : [];
  if (refs.length !== 1) fail('resume expects exactly one enrolled factor for the step-up principal');
  const key = base32(secret);
  const step = await nextStep(currentStep());
  const challenge = await session.request('POST', '/api/v1/auth/web-session/mfa/challenge', {
    headers: session.write(),
    body: { factor_ref: refs[0], code: totp(key, step) },
  });
  expectStatus(challenge, 200, 'mfa challenge');
  Object.assign(session, { factorRef: refs[0], key, lastStep: step });
}

async function finishGrantsAndObligations(stepup, stepupPassword, container, fixtureKeys, admin) {
  // 6. The teacher and finance grants, issued by the step-up principal (live school_administrator, aal2) through
  //    the tenant role-grant route; grants already live are skipped.
  const issuedGrants = await issueSchoolGrants(stepup, stepupPassword);
  log(`school role grants issued through the product route: ${issuedGrants.join(', ') || 'none (all already live)'}`);

  // 7. The opt-in synthetic assessment policy (see signSyntheticPolicy): the step-up principal creates and signs
  //    it through the product routes only, and only when E2E_SIGN_SYNTHETIC_ASSESSMENT_POLICY=true.
  await signSyntheticPolicy(stepup, container);

  // 8. The statement fixture: an issued invoice, issued only by the finance preparer through the obligation route.
  if (fixtureKeys.includes('E2E_STATEMENT_ADMISSION_NUMBER')) {
    log('an issued invoice already exists; no obligation batch issued');
  } else {
    await issueObligations(preparerEmail, preparerPassword);
  }

  // 9. P3 matrix step 9: the guardian's legacy binding and then both relationships, through product routes as the
  //    seeded school administrator (see linkGuardianLegacyRecord / establishP3Relationships). Then the fixtures
  //    file is rewritten once, read back (read-only) from the rows the product routes actually left live.
  await reproveSession(admin);
  await linkGuardianLegacyRecord(admin, container);
  const createdRelationships = await establishP3Relationships(admin, container);
  log(`P3 relationships established through the product route: ${createdRelationships.join(', ') || 'none (all already live or refused)'}`);
  const finalKeys = writeFixtures(container);
  const stillAbsent = FIXTURE_KEYS.filter((key) => !finalKeys.includes(key));
  log(`list A fixture values rewritten: ${finalKeys.join(', ') || 'none'}${stillAbsent.length ? `; not available: ${stillAbsent.join(', ')}` : ''}`);
  log('done: run the list A journeys with E2E_LIST_A_JOURNEYS=true against this stack');
}

/**
 * The operator (aal2, PLATFORM_ROLE_GRANT elevation) invites one school administrator for the synthetic school; the
 * captured token drives the setup ceremony and the acceptance, which must leave exactly one live school_administrator
 * grant for that address. Returns the generated password (kept in memory, written only to the accounts file).
 */
async function inviteAdministrator(operator, email, prefix, container) {
  const invite = await operator.request('POST', `/api/v1/platform/tenants/${TENANT_ID}/administrator-invitations`, {
    headers: operator.write(),
    body: { intent_id: randomUUID(), leaf_school_id: SCHOOL_ID, contact_email: email },
  });
  expectStatus(invite, 201, `administrator invitation (${prefix.toLowerCase()})`);
  const token = await invitationTokenFor(email, invite.json?.data?.id ?? invite.json?.id);
  const password = `${prefix}-${randomBytes(18).toString('base64url')}!9a`;
  await completeSetup(token, email, password);
  const invitee = await signIn(email, password);
  const accept = await invitee.request('POST', '/api/v1/identity/invitations/accept', {
    headers: invitee.write(),
    body: { intent_id: randomUUID(), token },
  });
  expectStatus(accept, 200, `invitation acceptance (${prefix.toLowerCase()})`);
  if (typeof accept.json?.data?.grant_id !== 'string') fail(`the ${prefix.toLowerCase()} acceptance returned no grant`);
  if (liveAdminGrants(container, email) !== 1) {
    fail(`the ${prefix.toLowerCase()} acceptance answered 200 but that account holds no single live school_administrator grant`);
  }
  return password;
}

// ---- run ----------------------------------------------------------------------------------------------------

const creds = readCredentials();
const operatorEmail = creds.get('SYNTH_OPERATOR_EMAIL');
const operatorPassword = creds.get('SYNTH_OPERATOR_PASSWORD');
if (!operatorEmail || !operatorPassword) fail('the operator credentials are missing from the accounts file; run seed.sh first');
const adminEmail = creds.get('SYNTH_ADMIN_EMAIL');
const adminPassword = creds.get('SYNTH_ADMIN_PASSWORD');
if (!adminEmail || !adminPassword) fail('the school administrator credentials are missing from the accounts file; run seed.sh first');
const preparerEmail = creds.get('SYNTH_PREPARER_EMAIL');
const preparerPassword = creds.get('SYNTH_PREPARER_PASSWORD');
if (!preparerEmail || !preparerPassword) fail('the finance preparer credentials are missing from the accounts file; run seed.sh first');

// A completed seed resumes automatically; a partial seed still hits the fresh-stack
// refusals below rather than enrolling another factor or inventing missing secrets.
const seededFactors = ['OPERATOR', 'ADMIN', 'STEPUP', 'GRADE_APPROVER', 'GUARDIAN', 'PAYER', 'LEARNER'];
const completedSeed = seededFactors.every((key) => creds.get(`SYNTH_${key}_EMAIL`) &&
  creds.get(`SYNTH_${key}_PASSWORD`) && creds.get(`SYNTH_${key}_TOTP_SECRET`));
// Resume (BP_SEED_RESUME=grants or a completed seed): steps 1-5 already completed on this stack, so the accounts file holds the step-up
// principal and its enrolled factor. Only steps 6-9 run, through the same product routes; no account, factor,
// invitation or credential is created or changed, and the accounts file is not rewritten.
if (process.env.BP_SEED_RESUME === 'grants' || completedSeed) {
  const email = creds.get('SYNTH_STEPUP_EMAIL');
  const password = creds.get('SYNTH_STEPUP_PASSWORD');
  const secret = creds.get('SYNTH_STEPUP_TOTP_SECRET');
  if (email !== STEPUP_EMAIL || !password || !secret) fail('resume needs a completed seed: the step-up principal or its factor is missing from the accounts file');
  const adminSecret = creds.get('SYNTH_ADMIN_TOTP_SECRET');
  if (!adminSecret) fail('resume needs the school administrator factor: SYNTH_ADMIN_TOTP_SECRET is missing from the accounts file');
  const container = dbContainer();
  if (liveAdminGrants(container) !== 1) fail('resume needs the step-up principal to hold exactly one live school_administrator grant');
  if (!grantTargetsPresent(container)) fail('the seeded teacher, finance preparer or finance approver profile is missing or inactive; run seed.sh first');
  psql(container, readP7Sql(join(SELFHOST, 'seed'))); // idempotent, credential-free: safe on a stack seeded before P7
  const fixtureKeys = writeFixtures(container);
  const stepup = await signIn(email, password);
  await challengeEnrolled(stepup, secret);
  // The P3 relationship writer (step 9) is the seeded school administrator, not the step-up principal.
  const admin = await signIn(adminEmail, adminPassword);
  await challengeEnrolled(admin, adminSecret);
  secretsSaved = true; // nothing new was enrolled, so no secret can be stranded
  await finishGrantsAndObligations(stepup, password, container, fixtureKeys, admin);
  process.exit(0);
}

// 1. Preconditions; nothing in this step changes auth state. The SQL writes only the grant-less grantee and the
//    two P3 test accounts, and refuses (rolling back) on an existing operator/administrator factor, an existing
//    step-up/grade-approver/guardian/payer account, or a pending administrator invitation. The P3 passwords are
//    generated here (hex, so the psql variable line needs no escaping) and reach psql on stdin, never argv.
const container = dbContainer();
const guardianPassword = randomBytes(16).toString('hex');
const payerPassword = randomBytes(16).toString('hex');
const learnerPassword = randomBytes(16).toString('hex');
psql(
  container,
  `\\set bp_p3_guardian_password '${guardianPassword}'
\\set bp_p3_payer_password '${payerPassword}'
\\set bp_p3_learner_password '${learnerPassword}'
${readFileSync(SQL_FILE, 'utf8')}`,
);
psql(container, readP7Sql(join(SELFHOST, 'seed')));
log('P7 journey fixtures (admission application, dormitory, teacher-guardian conversation and message; conduct case and hearing, library copy, transport route and trip, asset, stock item) written');
log('synthetic grantee, P3 guardian/payer/learner accounts and scope fixtures written; preconditions hold (no factor, no step-up account, no pending administrator invitation)');
if (!grantTargetsPresent(container)) fail('the seeded teacher, finance preparer or finance approver profile is missing or inactive; run seed.sh first');
if (!feeVersionPublished(container)) fail('the seeded fee-policy version is missing or not published; run seed.sh first');
// Non-secret journey values: written now, independent of the auth steps below.
const fixtureKeys = writeFixtures(container);
const absent = FIXTURE_KEYS.filter((key) => !fixtureKeys.includes(key));
log(`list A fixture values written to e2e-fixtures.local.env: ${fixtureKeys.join(', ') || 'none'}${absent.length ? `; not available: ${absent.join(', ')}` : ''}`);
// Refuse before any factor is enrolled if invitations would not be captured (no secret is ever stranded).
const capture = spawnSync('docker', ['exec', backendContainer(), 'node', '-p', 'process.env.INVITATION_CAPTURE_ENABLED === "true"'], { encoding: 'utf8' });
if ((capture.stdout ?? '').trim() !== 'true') fail('invitation capture is off: bring the backend up with docker-compose.staging.yml (INVITATION_CAPTURE_ENABLED), then reseed a fresh stack');
const operator = await signIn(operatorEmail, operatorPassword);
const admin = await signIn(adminEmail, adminPassword);

// 2. The operator's factor: the administrator invitation requires an aal2 operator with a recent step-up.
const operatorSecret = await enrolTotp(operator, operatorPassword);
await elevate(operator, 'PLATFORM_ROLE_GRANT', operatorPassword);

// 3. Invitation, setup ceremony and acceptance: the only way the step-up account and the independent grade approver
//    come into existence (one PLATFORM_ROLE_GRANT elevation covers both invitations).
const stepupPassword = await inviteAdministrator(operator, STEPUP_EMAIL, 'Stepup', container);
log('the step-up principal was invited, set its password through the setup ceremony and holds a live school_administrator grant');
const approverPassword = await inviteAdministrator(operator, GRADE_APPROVER_EMAIL, 'Approver', container);
log('the independent grade approver was invited the same way and holds a live school_administrator grant');

// 4. The remaining factors, on a fresh step-up session that carries the accepted tenant membership. The P3
//    guardian, payer and learner accounts are outside the MFA-required population (mfa-required-principal.helper.ts:
//    only operator and school-administrator labels), so their sign-in is password-only; the factor is enrolled
//    and recorded all the same, so the accounts match every other synthetic principal and a tenant that turns on
//    require_mfa can still sign them in. `answersSignInChallenge` in apps/portal/e2e/auth-principals.ts records
//    that policy split for the Playwright fixture.
const adminSecret = await enrolTotp(admin, adminPassword);
const stepup = await signIn(STEPUP_EMAIL, stepupPassword);
const stepupSecret = await enrolTotp(stepup, stepupPassword);
const approverSession = await signIn(GRADE_APPROVER_EMAIL, approverPassword);
const approverSecret = await enrolTotp(approverSession, approverPassword);
const guardianSession = await signIn(GUARDIAN_EMAIL, guardianPassword);
const guardianSecret = await enrolTotp(guardianSession, guardianPassword);
const payerSession = await signIn(PAYER_EMAIL, payerPassword);
const payerSecret = await enrolTotp(payerSession, payerPassword);
const learnerSession = await signIn(LEARNER_EMAIL, learnerPassword);
const learnerSecret = await enrolTotp(learnerSession, learnerPassword);

// 5. One write of the accounts file, right after the last factor: a later failure never strands a secret.
writeCredentials({
  SYNTH_OPERATOR_TOTP_SECRET: operatorSecret,
  SYNTH_ADMIN_TOTP_SECRET: adminSecret,
  SYNTH_STEPUP_EMAIL: STEPUP_EMAIL,
  SYNTH_STEPUP_PASSWORD: stepupPassword,
  SYNTH_STEPUP_TOTP_SECRET: stepupSecret,
  SYNTH_GRADE_APPROVER_EMAIL: GRADE_APPROVER_EMAIL,
  SYNTH_GRADE_APPROVER_PASSWORD: approverPassword,
  SYNTH_GRADE_APPROVER_TOTP_SECRET: approverSecret,
  SYNTH_GUARDIAN_EMAIL: GUARDIAN_EMAIL,
  SYNTH_GUARDIAN_PASSWORD: guardianPassword,
  SYNTH_GUARDIAN_TOTP_SECRET: guardianSecret,
  SYNTH_PAYER_EMAIL: PAYER_EMAIL,
  SYNTH_PAYER_PASSWORD: payerPassword,
  SYNTH_PAYER_TOTP_SECRET: payerSecret,
  SYNTH_LEARNER_EMAIL: LEARNER_EMAIL,
  SYNTH_LEARNER_PASSWORD: learnerPassword,
  SYNTH_LEARNER_TOTP_SECRET: learnerSecret,
});
secretsSaved = true;
log('TOTP factors enrolled for the operator, the school administrator, the step-up principal, the grade approver, the guardian, the payer and the learner; accounts file updated (values not printed)');

// 6-9. Grants, the opt-in policy, the statement fixture and the P3 relationships (the last as the administrator).
await finishGrantsAndObligations(stepup, stepupPassword, container, fixtureKeys, admin);
