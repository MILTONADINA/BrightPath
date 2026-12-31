import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

/**
 * OWNER-GRANT-001 step 6: only modules whose operations are in
 * FIRST_SCHOOL_PORTAL_V1 list A are rebound from their DenyAll* grant source
 * to the role-grant resolver. This spec enumerates EVERY DenyAll* source
 * defined in backend/src and pins which ones are rebound, so adding a source,
 * removing one or rebinding another is a visible, reviewed change.
 */
const SRC = resolve(__dirname, '../..');

/** Every DenyAll* source, `relative/file.ts#Name`. All stay deny-all unless in REBOUND. */
const DENY_ALL_INVENTORY = [
  'activities/activities-capability-grants.port.ts#DenyAllActivityCapabilityGrants',
  'alumni/alumni-dm-capability-grants.port.ts#DenyAllAlumniDmCapabilityGrants',
  'alumni/alumni-event-capability.guard.ts#DenyAllAlumniEventGrantSource',
  'analytics/analytics-capability.guard.ts#DenyAllAnalyticsCapabilityGrantSource',
  'assessments/lms-quiz-journey-ports.ts#DenyAllLmsQuizCapabilityGrants',
  'assessments/lms-quiz-model-ports.ts#DenyAllLmsQuizCapabilityGrants',
  'cohort-profiles/cohort-profiles-capability.port.ts#DenyAllCohortProfilesCapabilityGrants',
  'common/capabilities/alumni-onboarding-events-contribution.capabilities.ts#DENY_ALL_ALUMNI_OEC_GRANTS',
  'common/capabilities/durable-process-files-use.capabilities.ts#DENY_ALL_FILES_USE_GRANTS',
  'common/capabilities/ict-support.capabilities.ts#DENY_ALL_ICT_GRANT_SOURCE',
  'common/capabilities/lms-assignment-model.capabilities.ts#DenyAllLmsCapabilityGrants',
  'common/capabilities/timetable.capabilities.ts#TIMETABLE_CAPABILITY_GRANTS_DENY_ALL',
  'common/capabilities/work-and-leave.capabilities.ts#DENY_ALL_WORK_LEAVE_GRANTS',
  'communication/outbox/comm-capability-grants.ts#DenyAllCommCapabilityGrants',
  'communication/voice/voice-capability-grants.ts#DenyAllVoiceCapabilityGrants',
  'finance-collection/ledger/ledger-provider-reversal.seam.ts#DenyAllProviderReversalEvidenceVerifier',
  'learner-membership/learner-membership-capability-grants.port.ts#DenyAllLearnerMembershipCapabilityGrants',
  'recruitment/recruitment-capability.guard.ts#DenyAllRecruitmentGrantSource',
  'release-activation/release-activation-ports.ts#DenyAllReleaseAuthorityVerifier',
  'release-activation/release-activation-ports.ts#DenyAllReleaseReadinessEvaluator',
  'release-activation/release-activation-ports.ts#DenyAllReleaseRevalidationEvaluator',
  'staff/payroll/payroll-capability.guard.ts#DenyAllPayrollGrantSource',
  'tenancy-lifecycle/revocation-custody.policy.ts#DenyAllCustodyExceptionGrants',
  'tenancy-lifecycle/revocation-effect.helper.ts#DenyAllRetainedPathGrants',
  'tenancy-lifecycle/tenancy-lifecycle-authority.port.ts#DenyAllTenancyLifecycleGrants',
  'tertiary-attendance/tertiary-attendance-admission.service.ts#DenyAllTertiaryAttendanceFlagSource',
  'tvet/tvet-placement-capability.guard.ts#DenyAllPlacementGrantSource',
  'university/university-capability-grants.ts#DenyAllTertiaryCapabilityGrants',
  'university/university-exam-capability.guard.ts#DenyAllExamCapabilityGrants',
  'university/university-tertiary-ports.ts#DenyAllTertiaryCapabilityGrants',
  'ux-journeys/release-catalogue.port.ts#DenyAllUxOperationGrants',
  'ux-journeys/ux-journeys-capability-grants.port.ts#DenyAllUxJourneysCapabilityGrants',
];

/**
 * The explicit allowlist: DenyAll source -> the module files that now bind
 * the role-grant adapter instead, and the list A rows that justify it.
 */
const REBOUND: Record<
  string,
  { adapter: string; modules: string[]; listA: string[] }
> = {
  DenyAllTenancyLifecycleGrants: {
    adapter: 'RoleGrantTenancyLifecycleGrants',
    modules: [
      'tenancy-lifecycle/tenancy-lifecycle.module.ts',
      'platform/tenant-lifecycle/platform-tenant-lifecycle.module.ts',
    ],
    listA: ['BP-TENANT-RESTRICT-001', 'BP-SAAS-ACTIVATE-001'],
  },
  DenyAllCohortProfilesCapabilityGrants: {
    adapter: 'RoleGrantCohortProfilesGrants',
    modules: ['cohort-profiles/cohort-profiles.module.ts'],
    listA: ['BP-OPS-SIGNAL-001'],
  },
};

/**
 * Feature 30 FR-073: modules bound to the stored named school grants instead
 * of a DenyAll source. A DenyAll left as a constructor default stays listed.
 */
const NAMED_GRANT_BOUND: Record<
  string,
  { adapter: string; modules: string[] }
> = {
  DEPARTMENT_CAPABILITY_GRANTS: {
    adapter: 'StoredDepartmentCapabilityGrants',
    modules: ['departments/departments.module.ts'],
  },
  DenyAllCommCapabilityGrants: {
    adapter: 'StoredCommCapabilityGrants',
    modules: [
      'communication/communication.module.ts',
      'communication/sms/sms.module.ts',
      'hod/hod.module.ts',
      'messages/messages.module.ts',
      'notifications/notification.module.ts',
    ],
  },
};

/**
 * BP-GRANT-REBIND-RATCHET: controllers that name a list A operation id and are
 * STILL admitted by the user_roles label guard (RolesGuard). This allowlist may
 * only shrink: rebinding a controller to the role-grant store removes it here,
 * and a new label-gated list A controller fails the spec. Removed 2026-11-18
 * (finance/attendance/grades rebind): attendance-configured-commit,
 * attendance-configured-session, attendance-correction, attendance-policy,
 * academic-publication-grades, academic-publication-publication,
 * academic-publication-reviews (32 -> 25). Removed 2026-11-18 (grant-rewire
 * review F4, teacher-assignment writers): academic-assignment-version (25 -> 24);
 * imports/staff/assign-class-teacher and timetables/assign-teacher moved off
 * their label-gated controllers onto SchoolCapabilityGuard. Removed 2026-11-26
 * (P1 #8): reports/report-projection (BP-REPORT-VIEW-001) (19 -> 18). Finance routes never used
 * RolesGuard; their label/empty sources are pinned in GRANT_STORE_SOURCES.
 */
const LIST_A_LABEL_GATED_ALLOWLIST = [
  'academic-publication/academic-publication-bulk.controller.ts',
  'academic/academic-assessment-assignments.controller.ts',
  'academic/academic-assessment-policy.controller.ts',
  'academic/academic-assessment-read.controller.ts',
  'academic/academic-structure.controller.ts',
  'communication/sms/sms-budget.controller.ts',
  'enrollments/enrollments-batch-withdraw.controller.ts',
  'entitlements/entitlements-subscription.controller.ts',
  'grades/grades-revision.controller.ts',
  'identity/identity-account.controller.ts',
  'identity/identity-invitations.controller.ts',
  'onboarding/invitation-reissue.controller.ts',
  'onboarding/invitation-revoke.controller.ts',
  'tenancy-lifecycle/tenant-restriction.controller.ts',
  'tenancy-lifecycle/tenant-subscription-terms.controller.ts',
];

/**
 * BP-GRANT-REBIND-SOURCES: non-DenyAll grant sources of list A modules that
 * now answer from the role-grant store. Each must import the grant-store
 * helper and must not read a user_roles label or the deny-by-default lists.
 */
const GRANT_STORE_SOURCES: Record<string, { uses: RegExp; never: RegExp }> = {
  'finance-collection/finance-collection-capability.service.ts': {
    uses: /schoolCapabilityGrants\(/,
    never: /return Promise\.resolve\(\[\]\)|\.user_roles\b/,
  },
  'finance-adjustments/finance-adjustments-admission.guard.ts': {
    uses: /schoolCapabilityGrants\(/,
    never: /\.user_roles\b|financeAdjustmentsCapabilitiesForRole/,
  },
  'academic-publication/academic-publication-actor.helper.ts': {
    uses: /schoolCapabilityGrants\(/,
    never: /isAcademicPublicationGranted|authorizedRoles|\.user_roles\b/,
  },
  'attendance/attendance-configured-session-read.helper.ts': {
    uses: /resolveGrantedAttendanceCohort\(/,
    never: /assertAttendanceClassReadable|authorizedRoles|userRoles/,
  },
  'attendance/attendance-configured-session.service.ts': {
    uses: /resolveGrantedAttendanceCohort\(/,
    never: /resolveAuthorizedAttendanceClassOrganization/,
  },
  'attendance/attendance-configured-commit.service.ts': {
    uses: /resolveGrantedAttendanceCohort\(/,
    never: /resolveAuthorizedAttendanceClassOrganization/,
  },
  'attendance/attendance-correction.service.ts': {
    uses: /resolveGrantedAttendanceCohort\(/,
    never: /resolveAuthorizedAttendanceClassOrganization/,
  },
};

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return sources(p);
    return p.endsWith('.ts') &&
      !p.endsWith('.spec.ts') &&
      !p.includes('spec-helper')
      ? [p]
      : [];
  });
}

const files = sources(SRC).map((p) => ({
  rel: relative(SRC, p),
  text: readFileSync(p, 'utf8'),
}));

describe('OWNER-GRANT-001 DenyAll grant-source rebinding', () => {
  it('enumerates every DenyAll* source definition (a new or removed one fails here)', () => {
    const found: string[] = [];
    const def = /(?:class|const) (DenyAll\w*|\w*DENY_ALL\w*)/g;
    for (const f of files) {
      for (const m of f.text.matchAll(def)) found.push(`${f.rel}#${m[1]}`);
    }
    expect(found.sort()).toEqual([...DENY_ALL_INVENTORY].sort());
  });

  it.each(Object.entries(REBOUND))(
    '%s is rebound only in its list A modules',
    (name, spec) => {
      for (const module of spec.modules) {
        const text = files.find((f) => f.rel === module)?.text ?? '';
        expect(text).not.toMatch(new RegExp(`\\b${name}\\b`));
        expect(text).toMatch(new RegExp(`useExisting: ${spec.adapter}\\b`));
      }
      // No other production file binds the rebound DenyAll source any more.
      const binders = files.filter((f) =>
        new RegExp(`(useClass|useExisting): ${name}\\b|new ${name}\\(`).test(
          f.text,
        ),
      );
      expect(binders.map((f) => f.rel)).toEqual([]);
    },
  );

  it('the role-grant adapters are bound nowhere but the allowlisted modules', () => {
    const adapters = Object.values(REBOUND).map((r) => r.adapter);
    const allowed = new Set(Object.values(REBOUND).flatMap((r) => r.modules));
    const users = files.filter(
      (f) =>
        !f.rel.startsWith('auth/role-grants/') &&
        adapters.some((a) => new RegExp(`\\b${a}\\b`).test(f.text)),
    );
    expect(users.map((f) => f.rel).sort()).toEqual([...allowed].sort());
  });

  it.each(Object.entries(NAMED_GRANT_BOUND))(
    '%s gives way to the stored named grants in exactly its bound modules',
    (name, spec) => {
      const binds = new RegExp(`useClass: ${spec.adapter}\\b`);
      expect(files.filter((f) => binds.test(f.text)).map((f) => f.rel)).toEqual(
        [...spec.modules].sort(),
      );
      expect(
        files
          .filter((f) => new RegExp(`useClass: ${name}\\b`).test(f.text))
          .map((f) => f.rel),
      ).toEqual([]);
    },
  );

  it('every source that is not rebound is still referenced deny-all (none silently removed)', () => {
    const rebound = new Set(Object.keys(REBOUND));
    for (const entry of DENY_ALL_INVENTORY) {
      const name = entry.split('#')[1];
      if (rebound.has(name)) continue;
      const uses = files.filter((f) =>
        new RegExp(`\\b${name}\\b`).test(f.text),
      );
      expect(uses.length).toBeGreaterThan(0);
    }
  });

  it('BP-GRANT-REBIND-RATCHET: label-gated list A controllers only shrink', () => {
    const catalogue = files.find(
      (f) => f.rel === 'auth/role-grants/first-school-role.catalogue.ts',
    )!.text;
    const ids = [
      ...catalogue.split('as const;')[0].matchAll(/'(BP-[A-Z-]+-001)'/g),
    ].map((m) => m[1]);
    // 55 = the 46 profile rows + the 8 rows the owner added (K14:59) + profile
    // row 55, BP-ENROLMENT-BATCH-001 (O-3; ERRATA-2026-11-25.md decision 1).
    expect(ids).toHaveLength(55);
    const gated = files
      .filter((f) => f.rel.endsWith('.controller.ts'))
      .filter((f) => {
        if (f.rel === 'finance/finance-students.controller.ts') {
          // Mixed controller: only the statement handlers declare list A.
          // Check both groups, rather than exempting the controller unchecked.
          const { FinanceStudentsController } =
            require('../../finance/finance-students.controller') as typeof import('../../finance/finance-students.controller');
          const { FinanceStudentStatementGuard } =
            require('../../finance/finance-student-statement.guard') as typeof import('../../finance/finance-student-statement.guard');
          const { RolesGuard } =
            require('../roles.guard') as typeof import('../roles.guard');
          const { SchoolCapabilityGuard } =
            require('./school-capability.guard') as typeof import('./school-capability.guard');
          expect(
            Reflect.getMetadata('__guards__', FinanceStudentsController),
          ).not.toContain(RolesGuard);
          expect(FinanceStudentStatementGuard.prototype).toBeInstanceOf(
            SchoolCapabilityGuard,
          );
          for (const route of ['listForStatements', 'statement'] as const) {
            const handler = FinanceStudentsController.prototype[route];
            expect(Reflect.getMetadata('__guards__', handler)).toEqual([
              FinanceStudentStatementGuard,
            ]);
            expect(Reflect.getMetadata('roles', handler)).toBeUndefined();
            expect(
              Reflect.getMetadata('schoolGrantCapability', handler),
            ).toEqual(['BP-STATEMENT-VIEW-001']);
          }
          for (const route of [
            'listBasic',
            'search',
            'invoiceTenant',
            'invoiceStudentProfile',
          ] as const) {
            const handler = FinanceStudentsController.prototype[route];
            expect(Reflect.getMetadata('__guards__', handler)).toEqual([
              RolesGuard,
            ]);
            expect(Reflect.getMetadata('roles', handler)).toEqual([
              'admin',
              'finance',
              'bursar',
            ]);
            expect(
              Reflect.getMetadata('schoolGrantCapability', handler),
            ).toBeUndefined();
          }
          return false;
        }
        if (f.rel === 'identity/identity-invitation-reissue.controller.ts') {
          const { IdentityInvitationReissueController } =
            require('../../identity/identity-invitation-reissue.controller') as typeof import('../../identity/identity-invitation-reissue.controller');
          const { SchoolCapabilityGuard } =
            require('./school-capability.guard') as typeof import('./school-capability.guard');
          const { SKIP_ROLES_KEY } =
            require('../skip-roles.decorator') as typeof import('../skip-roles.decorator');
          const handler = IdentityInvitationReissueController.prototype.reissue;
          // RolesGuard still enforces principal liveness, but labels grant no
          // authority: the route explicitly skips them and requires a grant.
          expect(Reflect.getMetadata(SKIP_ROLES_KEY, handler)).toBe(true);
          expect(Reflect.getMetadata('roles', handler)).toBeUndefined();
          expect(Reflect.getMetadata('__guards__', handler)).toContain(
            SchoolCapabilityGuard,
          );
          expect(Reflect.getMetadata('schoolGrantCapability', handler)).toEqual(
            ['BP-INVITATION-REISSUE-001'],
          );
          return false;
        }
        if (f.rel === 'students/students.controller.ts') {
          // The learner list read keeps its label path and ADDS the
          // roster-batch grant holder's read-back (INV-AUTHZ-046). Only the
          // list read is additive; no other student route is widened.
          const { StudentsController } =
            require('../../students/students.controller') as typeof import('../../students/students.controller');
          const { StudentsListReadGuard } =
            require('../../students/students-list-read.guard') as typeof import('../../students/students-list-read.guard');
          const controller = StudentsController;
          expect(
            Reflect.getMetadata('__guards__', controller.prototype.findAll),
          ).toEqual([StudentsListReadGuard]);
          expect(
            Reflect.getMetadata(
              'schoolGrantCapability',
              controller.prototype.findAll,
            ),
          ).toEqual(['BP-LEARNER-ONBOARD-BATCH-001']);
          // The page's own aggregate is the same read-back of the batch.
          expect(
            Reflect.getMetadata(
              'schoolGrantCapability',
              controller.prototype.getStats,
            ),
          ).toEqual(['BP-LEARNER-ONBOARD-BATCH-001']);
          for (const handler of [
            'create',
            'countStudents',
            'findOne',
          ] as const) {
            expect(
              Reflect.getMetadata('__guards__', controller.prototype[handler]),
            ).not.toContain(StudentsListReadGuard);
          }
          return false;
        }
        if (
          f.rel === 'record-boundaries/finance/statement-cohort.controller.ts'
        ) {
          // Row 41 (BP-STATEMENT-VIEW-001; OWNER_DECISIONS_2026-10-07.md:699, role names are labels): the
          // statement page is grant-only. The export keeps RolesGuard with an
          // empty role list, so it still refuses every caller.
          const { RecordBoundaryStatementCohortController } =
            require('../../record-boundaries/finance/statement-cohort.controller') as typeof import('../../record-boundaries/finance/statement-cohort.controller');
          const { RolesGuard } =
            require('../roles.guard') as typeof import('../roles.guard');
          const { SchoolCapabilityGuard } =
            require('./school-capability.guard') as typeof import('./school-capability.guard');
          const controller = RecordBoundaryStatementCohortController;
          expect(Reflect.getMetadata('__guards__', controller)).not.toContain(
            RolesGuard,
          );
          expect(
            Reflect.getMetadata('__guards__', controller.prototype.page),
          ).toEqual([SchoolCapabilityGuard]);
          expect(
            Reflect.getMetadata('roles', controller.prototype.page),
          ).toBeUndefined();
          expect(
            Reflect.getMetadata(
              'schoolGrantCapability',
              controller.prototype.page,
            ),
          ).toEqual(['BP-STATEMENT-VIEW-001']);
          expect(
            Reflect.getMetadata('__guards__', controller.prototype.export),
          ).toEqual([RolesGuard]);
          expect(
            Reflect.getMetadata('roles', controller.prototype.export),
          ).toEqual([]);
          return false;
        }
        if (
          f.rel === 'academic-grade-levels.controller.ts' ||
          f.rel === 'classes/classes-grade-levels.controller.ts'
        ) {
          // Mixed controller (feature 30, "Who may create a grade level"): the
          // create is grant-only, by the school-grant door with no role label.
          // The academic list read keeps its labels and adds the named holder's
          // read-back; it is the only other handler with the door.
          const Controller =
            f.rel === 'academic-grade-levels.controller.ts'
              ? (
                  require('../../academic-grade-levels.controller') as typeof import('../../academic-grade-levels.controller')
                ).AcademicGradeLevelsController
              : (
                  require('../../classes/classes-grade-levels.controller') as typeof import('../../classes/classes-grade-levels.controller')
                ).ClassesGradeLevelsController;
          const create = (Controller.prototype as { createGradeLevel: object })
            .createGradeLevel;
          expect(Reflect.getMetadata('roles', Controller)).toBeUndefined();
          expect(Reflect.getMetadata('roles', create)).toBeUndefined();
          expect(Reflect.getMetadata('schoolGrantDoorCapability', create)).toBe(
            'BP-ACADEMIC-LEVEL-001',
          );
          const handlers = Object.getOwnPropertyNames(Controller.prototype)
            .filter((name) => name !== 'constructor')
            .map((name) => ({
              name,
              handler: (Controller.prototype as Record<string, unknown>)[
                name
              ] as object,
            }));
          const doors = handlers
            .filter((h) =>
              Reflect.getMetadata('schoolGrantDoorCapability', h.handler),
            )
            .map((h) => h.name)
            .sort();
          expect(doors).toEqual(
            f.rel === 'academic-grade-levels.controller.ts'
              ? ['createGradeLevel', 'findAllGradeLevels']
              : ['createGradeLevel'],
          );
          for (const h of handlers) {
            if (h.name === 'createGradeLevel') continue;
            expect(Reflect.getMetadata('roles', h.handler)).toBeDefined();
          }
          return false;
        }
        if (f.rel !== 'enrollments/enrolment-exit.controller.ts') return true;
        // The list A writer is grant-only. The exit read keeps its label path and
        // adds the withdraw grant holder's read-back (INV-AUTHZ-046, #688).
        const { EnrolmentExitController } =
          require('../../enrollments/enrolment-exit.controller') as typeof import('../../enrollments/enrolment-exit.controller');
        const { RolesGuard } =
          require('../roles.guard') as typeof import('../roles.guard');
        const { SchoolCapabilityGuard } =
          require('./school-capability.guard') as typeof import('./school-capability.guard');
        const controller = EnrolmentExitController;
        expect(Reflect.getMetadata('__guards__', controller)).not.toContain(
          RolesGuard,
        );
        expect(
          Reflect.getMetadata('__guards__', controller.prototype.withdraw),
        ).not.toContain(RolesGuard);
        expect(
          Reflect.getMetadata('__guards__', controller.prototype.withdraw),
        ).toContain(SchoolCapabilityGuard);
        expect(
          Reflect.getMetadata('roles', controller.prototype.withdraw),
        ).toBeUndefined();
        expect(
          Reflect.getMetadata(
            'schoolGrantCapability',
            controller.prototype.withdraw,
          ),
        ).toEqual(['BP-PROGRESSION-WITHDRAW-001']);
        const { EnrolmentExitReadGuard } =
          require('../../enrollments/enrolment-exit-read.guard') as typeof import('../../enrollments/enrolment-exit-read.guard');
        expect(
          Reflect.getMetadata('__guards__', controller.prototype.read),
        ).toEqual([EnrolmentExitReadGuard]);
        return false;
      })
      .filter(
        (f) =>
          ids.some((id) => f.text.includes(id)) &&
          /\bRolesGuard\b/.test(f.text),
      )
      .map((f) => f.rel)
      .sort();
    expect(gated).toEqual([...LIST_A_LABEL_GATED_ALLOWLIST].sort());
  });

  it.each(Object.entries(GRANT_STORE_SOURCES))(
    'BP-GRANT-REBIND-SOURCES: %s answers from the role-grant store only',
    (rel, rule) => {
      const text = files.find((f) => f.rel === rel)?.text ?? '';
      expect(text).toMatch(rule.uses);
      expect(text).not.toMatch(rule.never);
    },
  );
});
