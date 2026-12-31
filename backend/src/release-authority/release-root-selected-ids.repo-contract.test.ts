/**
 * BM-147: which operation ids a release root would take. "Not in a release
 * root" has one mechanism: the catalogue row cites a requirement that is on no
 * list. A provisional row placed under a list-A requirement is taken by both
 * operation selectors whatever its comment says, so every selected id is pinned
 * here and a new one is red until someone adds it with its reason. Adding an id
 * is a rule 1 entry: it needs its own independent look.
 *
 * The practice builder and the hosted allowlist run from their own source. The
 * staging generator takes requirement ids only and cannot name a row.
 *
 * Runs on the host (gate [84]): the selectors live under deploy/ and scripts/.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { mkdtempSync } from '../../test/temp-root';
import { LIST_A_OPERATION_IDS } from '../auth/role-grants/first-school-role.catalogue';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import {
  generatePractice,
  type GeneratedPractice,
} from './testing/practice-generated-root.fixtures';

const REPO = resolve(__dirname, '../../..');
// The repository's own builder, not the copy vendored for the canonical run.
const PRACTICE_CORE = join(
  REPO,
  'deploy/selfhost/practice/practice-root-core.cjs',
);

// Selected today although commented DISABLED: owner confirms before main (ledger
// BM-147). The finance bindings of features 18 and 19 are noted as refused
// "until the finance rows are owner-approved" (feature 18 rows also "PENDING
// global-acceptance cell"); the platform administrator invitation is noted
// "listed, initially DISABLED".
// Ledger BM-147. Review file: merge-receipts/verifier-selected-ids-pin-54cbeb6fc3.json.
// supervisor ruling 2026-12-23, owner confirms before main
const COMMENTED_DISABLED = [
  'finance.correction.approve',
  'finance.correction.get',
  'finance.correction.list',
  'finance.correction.prepare',
  'finance.fee_item.create',
  'finance.fee_item.supersede',
  'finance.fee_policy.publish',
  'finance.fee_policy_draft.create',
  'finance.fee_policy_draft.revise',
  'finance.obligation.batch.create',
  'finance.obligation.batch.resume',
  'finance.report.view',
  'finance.reversal.decide',
  'finance.reversal.list',
  'finance.reversal.record',
  'finance.settlement.allocate',
  'finance.settlement.get',
  'finance.settlement.record_manual',
  'identity.platform_administrator.invitation_issue',
];

// Release control base rows and dependencies that only the hosted allowlist takes.
// Reason: the hosted allowlist takes these today; the pin records them as measured.
// Ledger BM-147. Review file: merge-receipts/verifier-selected-ids-pin-54cbeb6fc3.json.
// supervisor ruling 2026-12-23, owner confirms before main
const HOSTED_ONLY = [
  'auth.bff.web_session_elevate',
  'auth.bff.web_session_mfa_challenge',
  'auth.bff.web_session_mfa_verify',
  'auth.oauth.provider_callback',
  'meta.version_policy.check',
  'platform.tenant.provision',
  'public.lead.contact_submit',
  'release.authority.admit_artifact',
  'release.authority.admit_profile',
  'release.authority.change_cohort',
  'release.authority.lookup',
  'release.authority.recover',
  'release.authority.transition',
  'release.control.activate_manifest',
  'release.control.admit_manifest',
  'release.control.emergency_disable',
  'release.control.list_receipts',
  'release.control.rollback_manifest',
  'scheduler.attendance.notice_dispatch',
  'scheduler.audit.integrity',
  'scheduler.communication.evidence_expiry',
  'scheduler.communication.outbox',
  'scheduler.events.retention',
  'scheduler.exports.generate',
  'scheduler.jobs.drain',
  'scheduler.payments.cleanup',
  'scheduler.principals.exit_fence',
  'scheduler.subscriptions.lifecycle',
  'sync.reconciliation.conflict_read',
];

// The step-up ids practice publication adds to the builder's list.
// Reason: publication names these today; the pin records them as measured.
// Ledger BM-147. Review file: merge-receipts/verifier-selected-ids-pin-54cbeb6fc3.json.
// supervisor ruling 2026-12-23, owner confirms before main
const PUBLICATION_ONLY = [
  'auth.bff.web_session_elevate',
  'auth.bff.web_session_mfa_challenge',
  'auth.bff.web_session_mfa_verify',
];

// Every other id the practice builder takes: its list-A rows and the session
// and probe rows it names itself.
// Reason: the practice builder takes these today; the pin records them as measured.
// Ledger BM-147. Review file: merge-receipts/verifier-selected-ids-pin-54cbeb6fc3.json.
// supervisor ruling 2026-12-23, owner confirms before main
const SELECTED = [
  'academic.assessment_definition.change',
  'academic.assessment_definition.define',
  'academic.assignment.assign',
  'academic.assignment.end',
  'academic.assignment.supersede',
  'academic.calendar.draft',
  'academic.calendar.publish',
  'academic.cohort.publish',
  'academic.cohort.supersede',
  'academic.level_structure.create',
  'academic.level_structure.in_force',
  'academic.level_structure.supersede',
  'academic.subject.archive',
  'academic.subject.create',
  'academic.subject.in_force',
  'academic.subject.supersede',
  'academic.year.create',
  'access.role_grant.issue',
  'access.role_grant.revoke',
  'attendance.commit.read',
  'attendance.mark.correct',
  'attendance.policy.current',
  'attendance.policy.draft',
  'attendance.policy.list',
  'attendance.policy.publish',
  'attendance.session.commit',
  'attendance.session.list',
  'attendance.session.open',
  'attendance.session.read',
  'attendance.session.roster',
  'auth.bff.setup_complete',
  'auth.bff.web_session_login',
  'auth.bff.web_session_logout',
  'auth.bff.web_session_mfa_enroll',
  'auth.bff.web_session_mfa_factors',
  'auth.bff.web_session_mfa_replace',
  'auth.bff.web_session_refresh',
  'auth.bff.web_session_status',
  'enrolment.existing_batch.cancel',
  'enrolment.existing_batch.commit',
  'enrolment.existing_batch.items',
  'enrolment.existing_batch.read',
  'enrolment.existing_batch.validate',
  'enrolment.membership.create',
  'enrolment.prerequisite-policy.draft',
  'enrolment.prerequisite-policy.publish',
  'enrolment.prerequisite.authorize',
  'identity.invitation.issue',
  'identity.invitation.revoke',
  'identity.self.password_status.read',
  'identity.self.roles.read',
  'learner.onboard.create',
  'meta.health.liveness',
  'meta.health.readiness',
  'operations.signal.journey.read',
  'platform.tenant.activation_offers_read',
  'platform.tenant.restrict',
  'platform.tenant.restriction_lift',
  'platform.tenant.subscription_activate',
  'progression.enrolment.withdraw',
  'publication.grade.correct',
  'publication.grade.decide',
  'publication.grade.draft.cohort.read',
  'publication.grade.draft.save',
  'publication.grade.history.read',
  'publication.grade.publish',
  'publication.grade.published.read',
  'publication.grade.submit',
  'publication.grade.withdraw',
  'publication.policy.current.read',
  // Reason: the read of who may be assigned, under the assignment requirement.
  // Ledger BM-147. Review file: merge-receipts/verifier-assign-holder-0ad48d5fce.json.
  // supervisor ruling 2026-12-23, owner confirms before main
  'timetable.assignable_teacher.list',
];

// Integration 4: rows of judged members that cite list-A requirements, so both
// selectors take them. Nothing here is signed or enabled by this pin.

// Reads serving listed requirements (9).
// Reason: the pickers and lists the screens of those requirements need, from
// members reads 2b (87a23b6c71: year, staff, calendar, cohort and assignment
// reads; the year list left for the joined head's year choices), class teacher (edb1da921a: its list), J002 (4bab44a138: the two
// enrolment reads) and grade chain (76c8b93981: the draft assessments list;
// its awaiting list left with its route at the join).
// Ledger BM-172, BM-176.
// Review file: merge-receipts/verifier-integration4-744e86ccf6.json.
// supervisor ruling 2026-12-23, owner confirms before main
const INTEGRATION_4_READS = [
  'academic.assignment.list',
  'academic.assignment.staff_choices',
  'academic.calendar.list',
  'academic.calendar.validation',
  'academic.class_teacher.list',
  'academic.cohort.list',
  'enrolment.membership.list',
  'enrolment.prerequisite-policy.read',
  'publication.grade.draft.assessments.read',
];

// Writes ruled under a listed requirement, owner confirms (2).
// Reason: member class teacher (edb1da921a); both cite
// BP-ACADEMIC-ASSIGNMENT-001 (ruling BM-105). The owner confirms them or moves
// them to a pending id before main.
// Ledger BM-172, BM-176.
// Review file: merge-receipts/verifier-integration4-744e86ccf6.json.
// supervisor ruling 2026-12-23, owner confirms before main
const INTEGRATION_4_WRITES = [
  'academic.class_teacher.assign',
  'academic.class_teacher.clear',
];

const PROBES = ['meta.health.liveness', 'meta.health.readiness'];
const sorted = (ids: Iterable<string>) => [...ids].sort();

const ids = new Map(
  RELEASE_CATALOGUE_ENTRIES.map((entry) => [
    `backend:${entry.binding}`,
    entry.catalogue_operation_id,
  ]),
);

/** The operation ids the builder allowed. */
function allowed(root: GeneratedPractice): string[] {
  return sorted(
    JSON.parse(
      /^PRACTICE_RELEASE_ALLOWLIST_JSON='(.*)'$/m.exec(
        root.files['practice.env'],
      )?.[1] ?? '[]',
    ) as string[],
  );
}

/** The operation ids one of its signed profiles enables. */
function enabled(root: GeneratedPractice): string[] {
  const name = Object.keys(root.files).find((file) =>
    /^profile-.*\.json$/.test(file),
  );
  const { body } = JSON.parse(root.files[name ?? 'profile-missing']) as {
    body: { enabled_operations: string[] };
  };
  return sorted(body.enabled_operations.map((op) => ids.get(op) ?? op));
}

/** The hosted script's own buildAllowlist, over the catalogue as a build. */
function hostedSelection(): string[] {
  const backend = mkdtempSync(join(tmpdir(), 'bp-hosted-ids-'));
  const emit = (name: string, value: object) => {
    const file = join(backend, 'dist', `${name}.js`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `module.exports = ${JSON.stringify(value)};`);
  };
  emit('release-catalogue/release-catalogue.entries', {
    RELEASE_CATALOGUE_ENTRIES,
  });
  emit('auth/role-grants/first-school-role.catalogue', {
    LIST_A_OPERATION_IDS,
  });
  const script = createRequire(__filename)(
    join(REPO, 'backend/scripts/hosted-release-root.cjs'),
  ) as { buildAllowlist(dir: string): string[] };
  try {
    return script.buildAllowlist(backend);
  } finally {
    rmSync(backend, { recursive: true, force: true });
  }
}

/**
 * Node's notice that the catalogue the staging generator imports is a `.ts`
 * file under a package.json with no "type". Anchored on its code and that one
 * file, so any other stderr output still fails.
 */
const TYPELESS_CATALOGUE_NOTICE =
  /^\(node:\d+\) \[MODULE_TYPELESS_PACKAGE_JSON\] Warning: Module type of file:[^\n]+\/auth\/role-grants\/first-school-role\.catalogue\.ts is not specified and it doesn't parse as CommonJS\.\nReparsing as ES module because module syntax was detected\. This incurs a performance overhead\.\nTo eliminate this warning, add "type": "module" to [^\n]+package\.json\.\n(?:\(Use `node --trace-warnings \.\.\.` to show where the warning was created\)\n)?/m;

describe('BM-147 the operation ids a release root would take', () => {
  const practiceAllow = sorted([
    ...SELECTED,
    ...INTEGRATION_4_READS,
    ...INTEGRATION_4_WRITES,
    ...COMMENTED_DISABLED,
  ]);

  it('the practice builder takes exactly the pinned ids', () => {
    const root = generatePractice(
      'practice-ids-pin',
      'practice-local-staging',
      false,
      false,
      [],
      PRACTICE_CORE,
    );
    expect(allowed(root)).toEqual(practiceAllow);
    expect(enabled(root)).toEqual(
      practiceAllow.filter((id) => !PROBES.includes(id)),
    );
  }, 120_000);

  it('practice publication adds only the pinned step-up ids', () => {
    const root = generatePractice(
      'practice-ids-pin',
      'practice-local-staging',
      'v4',
      true,
      [],
      PRACTICE_CORE,
    );
    expect(allowed(root)).toEqual(
      sorted([...practiceAllow, ...PUBLICATION_ONLY]),
    );
  }, 120_000);

  it('the hosted allowlist takes exactly the pinned ids', () => {
    expect(sorted(hostedSelection())).toEqual(
      sorted([...practiceAllow, ...HOSTED_ONLY]),
    );
  });

  it('the staging generator takes requirement ids only and no catalogue row', () => {
    const generator = join(
      REPO,
      'deploy/selfhost/staging/gen-staging-release-root.mjs',
    );
    const run = (...args: string[]) => {
      const child = spawnSync(process.execPath, [generator, ...args], {
        encoding: 'utf8',
      });
      const stderr = child.stderr.replace(TYPELESS_CATALOGUE_NOTICE, '');
      return { status: child.status, stdout: child.stdout, stderr };
    };
    const out = mkdtempSync(join(tmpdir(), 'bp-staging-ids-'));
    const made = run(out, 'local-test', 'FIRST_SCHOOL_PORTAL_V1');
    const digest = /^RELEASE_BOOT_POLICY_SHA256=([a-f0-9]{64})$/m.exec(
      made.stdout,
    )?.[1];
    // Verify refuses a root that admits any id outside the requirement list.
    const verified = run('--verify', out, digest ?? '');
    rmSync(out, { recursive: true, force: true });
    expect([verified.status, verified.stderr]).toEqual([0, '']);
    expect(verified.stdout).toMatch(/admitted_requirements=\d+$/m);
    // A catalogue row cannot be asked for: one listed, one control, one unlisted.
    const rows = [
      'enrolment.membership.create',
      'release.control.activate_manifest',
      'access.named_approver.read',
    ];
    const catalogued = new Set(ids.values());
    expect(rows.filter((id) => !catalogued.has(id))).toEqual([]);
    for (const id of rows) {
      const refused = run(join(out, 'row'), 'local-test', id);
      expect([refused.status, refused.stderr.trim()]).toEqual([
        1,
        `Refusing an unknown release requirement or profile: ${id}`,
      ]);
    }
  }, 60_000);
});
