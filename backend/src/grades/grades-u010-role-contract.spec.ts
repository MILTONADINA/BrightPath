import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { GradesEnrollmentsController } from './grades-enrollments.controller';
import { GradesReadController } from './grades-read.controller';
import { GradesReportsController } from './grades-reports.controller';
import { GradesVerificationController } from './grades-verification.controller';
import { GradesWorkflowController } from './grades-workflow.controller';
import { randomUUID } from 'crypto';
import { ForbiddenException } from '@nestjs/common';
import { AcademicStandingDecisionController } from './academic-standing-decision.controller';
import { AcademicStandingDecisionService } from './academic-standing-decision.service';
import { GradesAcademicStandingService } from './grades-academic-standing.service';
import {
  fakePrisma,
  makeTable,
} from './transcript-issuer-key-fake.spec-helper';
import type { Row } from './transcript-issuer-key-fake.spec-helper';

function routeRoles(target: object, method: string): string[] {
  return Reflect.getMetadata(
    ROLES_KEY,
    (target as Record<string, unknown>)[method],
  ) as string[];
}

describe('R123/U010 grade leadership role contract', () => {
  it('keeps Director of Studies reachable on enrollment reads after writes', () => {
    const roles = routeRoles(
      GradesEnrollmentsController.prototype,
      'listEnrollments',
    );
    expect(roles).toContain(UserRole.DIRECTOR_OF_STUDIES);
  });

  it('admits Deputy Academics and Director of Studies to grade distributions', () => {
    const list = routeRoles(GradesReadController.prototype, 'findAll');
    const stats = routeRoles(
      GradesReportsController.prototype,
      'getGradeStatistics',
    );
    for (const role of [
      UserRole.DEPUTY_ACADEMICS,
      UserRole.DIRECTOR_OF_STUDIES,
    ]) {
      expect(list).toContain(role);
      expect(stats).toContain(role);
    }
  });

  it('keeps the advertised deputy approval and release actions reachable', () => {
    expect(
      routeRoles(GradesVerificationController.prototype, 'verifyAsHOD'),
    ).toContain(UserRole.DEPUTY_PRINCIPAL);
    expect(
      routeRoles(GradesWorkflowController.prototype, 'publishByAssessments'),
    ).toContain(UserRole.DEPUTY_ACADEMICS);
  });

  it('admits Exam Officer to the organization-bound alternate transcript route', () => {
    expect(
      routeRoles(GradesReportsController.prototype, 'getTranscript'),
    ).toContain(UserRole.EXAM_OFFICER);
  });
});

/**
 * PRODUCT-D3 trace anchor, US-90.12 (BP-BLUEPRINT-0590-001), as a role contract.
 * Only decision-making staff roles reach POST grades/standing/decisions; a learner,
 * guardian or teacher never can. Behind the route, the actor must CURRENTLY hold that
 * role at the learner's own school, the decision must carry its programme rule,
 * evidence, reason, notice and a later appeal deadline, and it is appended as a new
 * version. A cached GPA moving across any threshold records no decision.
 */
describe('grades role contract standing', () => {
  const TENANT = 'tenant-A';
  const SCHOOL = 'school-1';
  const SIBLING = 'school-2';
  const REGISTRAR = 'registrar-1';
  const OUTSIDER = 'registrar-2';
  const TEACHER = 'teacher-1';
  const LEARNER_USER = 'student-user-1';
  const LEARNER = '30000000-0000-4000-8000-000000000081';

  function setup() {
    const decisions: Row[] = [];
    const enrolments: Row[] = [
      {
        id: 'enr-1',
        tenant_id: TENANT,
        student_id: LEARNER,
        status: 'active',
        cumulative_gpa: 3.4,
        total_credits_earned: 60,
      },
    ];
    const db = fakePrisma({
      students: makeTable([
        {
          id: LEARNER,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          profile_id: LEARNER_USER,
          deleted_at: null,
        },
      ]),
      user_roles: makeTable([
        {
          user_id: REGISTRAR,
          tenant_id: TENANT,
          role: 'registrar',
          organization_id: SCHOOL,
        },
        {
          user_id: OUTSIDER,
          tenant_id: TENANT,
          role: 'registrar',
          organization_id: SIBLING,
        },
        {
          user_id: TEACHER,
          tenant_id: TENANT,
          role: 'teacher',
          organization_id: SCHOOL,
        },
        {
          user_id: LEARNER_USER,
          tenant_id: TENANT,
          role: 'student',
          organization_id: SCHOOL,
        },
      ]),
      student_program_enrollments: makeTable(enrolments),
      academic_standing_decisions: makeTable(
        decisions,
        [
          (r, d) => r.tenant_id === d.tenant_id && r.intent_id === d.intent_id,
          (r, d) =>
            r.tenant_id === d.tenant_id &&
            r.student_id === d.student_id &&
            r.decision_no === d.decision_no,
        ],
        (row) => {
          row.decided_at = new Date();
        },
      ),
      profiles: { findUnique: jest.fn(async () => ({ tenant_id: TENANT })) },
    });
    const audit = { logAwait: jest.fn(async () => undefined) };
    return {
      decisions,
      enrolments,
      controller: new AcademicStandingDecisionController(
        new AcademicStandingDecisionService(db.client as never, audit as never),
      ),
      records: new GradesAcademicStandingService(db.client as never),
      as: (userId: string, roles: string[]) =>
        ({
          user: { sub: userId, tenant_id: TENANT },
          authorizedRoles: roles,
        }) as never,
    };
  }
  const decision = (over: Record<string, unknown> = {}) =>
    ({
      intent_id: randomUUID(),
      student_id: LEARNER,
      standing_code: 'probation',
      programme_rule_ref: 'BSc-2026-rule-4',
      evidence_ref: 'senate-minute-2026-10-30',
      reason: 'Two consecutive terms below the programme minimum',
      notice_issued_at: '2026-11-01T09:00:00.000Z',
      appeal_deadline: '2026-11-15T09:00:00.000Z',
      ...over,
    }) as never;

  it('BP-BLUEPRINT-0590-AC-001 keeps standing a reasoned appealable decision not imposed by a cached GPA', async () => {
    // Route contract: learners, guardians and teachers cannot reach the decision route.
    const deciders = routeRoles(
      AcademicStandingDecisionController.prototype,
      'decide',
    );
    expect(deciders).toEqual(
      expect.arrayContaining([UserRole.REGISTRAR, UserRole.PRINCIPAL]),
    );
    for (const role of [UserRole.STUDENT, UserRole.PARENT, UserRole.TEACHER]) {
      expect(deciders).not.toContain(role);
    }

    const env = setup();
    // A cached GPA crossing any threshold changes no standing and writes no decision.
    for (const gpa of [1.2, 0.4, 3.95]) {
      env.enrolments[0].cumulative_gpa = gpa;
      const [view] = await env.records.gpaRecords(LEARNER_USER, LEARNER, true);
      expect(view.academic_standing).toBe('no_decision');
    }
    expect(env.decisions).toHaveLength(0);

    // Only current deciding staff of the learner's own school may decide.
    for (const [user, roles] of [
      [OUTSIDER, ['registrar']],
      [TEACHER, ['registrar']],
      [LEARNER_USER, ['student']],
    ] as const) {
      await expect(
        env.controller.decide(decision(), env.as(user, [...roles])),
      ).rejects.toBeInstanceOf(ForbiddenException);
    }
    // An appeal deadline not after notice is refused.
    await expect(
      env.controller.decide(
        decision({ appeal_deadline: '2026-11-01T09:00:00.000Z' }),
        env.as(REGISTRAR, ['registrar']),
      ),
    ).rejects.toMatchObject({
      response: { code: 'STANDING.APPEAL.DEADLINE_BEFORE_NOTICE' },
    });
    expect(env.decisions).toHaveLength(0);

    // The authorized, reasoned decision is recorded with its notice and appeal route.
    const recorded = await env.controller.decide(
      decision(),
      env.as(REGISTRAR, ['registrar']),
    );
    expect(recorded).toMatchObject({
      decision_no: 1,
      standing_code: 'probation',
      programme_rule_ref: 'BSc-2026-rule-4',
      evidence_ref: 'senate-minute-2026-10-30',
      decided_by: REGISTRAR,
    });
    expect(recorded.appeal_deadline.getTime()).toBeGreaterThan(
      recorded.notice_issued_at.getTime(),
    );
    // A later high GPA does not lift it; the decision, not the cache, is the standing.
    env.enrolments[0].cumulative_gpa = 3.99;
    const [after] = await env.records.gpaRecords(LEARNER_USER, LEARNER, true);
    expect(after.academic_standing).toBe('probation');
  });
});
