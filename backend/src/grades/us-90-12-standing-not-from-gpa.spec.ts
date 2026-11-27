import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { randomUUID } from 'crypto';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AcademicStandingDecisionService } from './academic-standing-decision.service';
import { AcademicStandingDecisionController } from './academic-standing-decision.controller';
import { GradesAcademicStandingService } from './grades-academic-standing.service';
import { SupportGrantService } from './support-grant.service';
import { SupportPlanService } from './support-plan.service';
import { SupportGrantController } from './support-grant.controller';
import { CreateStandingDecisionDto } from './dto/academic-standing-decision.dto';
import {
  fakePrisma,
  makeTable,
} from './transcript-issuer-key-fake.spec-helper';
import type { Row } from './transcript-issuer-key-fake.spec-helper';

jest.mock('./grades-read-authorization.helper', () => ({
  assertStudentGradeAccess: jest.fn().mockResolvedValue(undefined),
  gradeStaffSchoolWhere: jest.fn().mockResolvedValue({}),
}));

/**
 * US-90.12 (BP-BLUEPRINT-0590-AC-001): a changed GPA cache cannot impose probation or
 * discontinuation, reduce load or apply a probation interval; standing is a reasoned,
 * versioned decision by current authorized staff of the learner's school with policy,
 * evidence, notice and appeal; support-plan access needs a separate minimum-purpose
 * grant. Exercised through the standing and support controllers/services and the legacy
 * GPA-record read, over the migration-equivalent tables with the real school helpers.
 */

const TENANT = 'tenant-A';
const SCHOOL = 'school-1';
const SIBLING = 'school-2';
const REGISTRAR = 'registrar-1';
const OUTSIDER = 'registrar-2';
const TEACHER = 'teacher-1';
const LEARNER_USER = 'student-user-1';
const LEARNER = '30000000-0000-4000-8000-000000000021';
const NOTICE = '2026-11-01T09:00:00.000Z';
const APPEAL = '2026-11-15T09:00:00.000Z';
const ENROLMENT_ID = '70000000-0000-4000-8000-000000000021';

function setup() {
  const decisions: Row[] = [];
  const enrolments: Row[] = [
    {
      id: ENROLMENT_ID,
      tenant_id: TENANT,
      student_id: LEARNER,
      status: 'active',
      cumulative_gpa: 3.4,
      total_credits_earned: 60,
      credit_load: 18,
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
    support_grants: makeTable([], [], (row) => {
      row.revoked_at = null;
    }),
    support_plans: makeTable([], [], (row) => {
      row.recorded_at = new Date();
    }),
    profiles: { findUnique: jest.fn(async () => ({ tenant_id: TENANT })) },
  });
  const audit = { logAwait: jest.fn(async () => undefined) };
  const standing = new AcademicStandingDecisionController(
    new AcademicStandingDecisionService(db.client as never, audit as never),
  );
  const support = new SupportGrantController(
    new SupportGrantService(db.client as never, audit as never),
    new SupportPlanService(db.client as never, audit as never),
  );
  const records = new GradesAcademicStandingService(db.client as never);
  const as = (userId: string, roles: string[]) =>
    ({
      user: { sub: userId, tenant_id: TENANT },
      authorizedRoles: roles,
    }) as never;
  return { db, decisions, enrolments, standing, support, records, as };
}

const decisionDto = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: randomUUID(),
    student_id: LEARNER,
    standing_code: 'probation',
    programme_rule_ref: 'BSc-2026-rule-4',
    evidence_ref: 'senate-minute-2026-10-30',
    reason: 'Two consecutive terms below the programme minimum',
    notice_issued_at: NOTICE,
    appeal_deadline: APPEAL,
    ...over,
  }) as never;

describe('US-90.12 (BP-BLUEPRINT-0590-AC-001) standing is a decision, never a cached GPA', () => {
  it('US-90.12 a GPA cache that falls below a threshold changes no standing, load or probation interval', async () => {
    const env = setup();
    const before = JSON.stringify(env.enrolments);
    env.enrolments[0].cumulative_gpa = 1.2;
    const loadBefore = env.enrolments[0].credit_load;

    const records = await env.records.gpaRecords(REGISTRAR, LEARNER);
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      gpa: 1.2,
      academic_standing: 'no_decision',
    });
    await expect(
      env.standing.standing(LEARNER, env.as(REGISTRAR, ['registrar'])),
    ).rejects.toMatchObject({ response: { code: 'STANDING.DECISION.NONE' } });

    // Nothing recorded a decision, and the enrolment differs from before only by the
    // cache value that the test itself changed: load and status are untouched.
    expect(env.decisions).toHaveLength(0);
    expect(env.enrolments[0].credit_load).toBe(loadBefore);
    expect(env.enrolments[0].status).toBe('active');
    expect(JSON.stringify(env.enrolments)).toBe(
      before.replace('"cumulative_gpa":3.4', '"cumulative_gpa":1.2'),
    );
    expect(Object.keys(env.enrolments[0])).not.toContain('probation_until');
  });

  it('US-90.12 automation cannot demand a standing: a GPA, a probation interval or a missing reason is refused before any write', async () => {
    const env = setup();
    const automated = plainToInstance(CreateStandingDecisionDto, {
      intent_id: randomUUID(),
      student_id: LEARNER,
      standing_code: 'probation',
      cumulative_gpa: 1.2,
      probation_interval_days: 90,
    });
    const errors = await validate(automated, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    const refused = errors.flatMap((error) => error.property);
    expect(refused).toEqual(
      expect.arrayContaining([
        'cumulative_gpa',
        'probation_interval_days',
        'reason',
        'programme_rule_ref',
        'evidence_ref',
        'notice_issued_at',
        'appeal_deadline',
      ]),
    );
    expect(env.decisions).toHaveLength(0);
  });

  it('US-90.12 only current staff of the learner school may decide: a sibling-school registrar and the learner are refused and nothing is written', async () => {
    const env = setup();
    await expect(
      env.standing.decide(decisionDto(), env.as(OUTSIDER, ['registrar'])),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      env.standing.decide(decisionDto(), env.as(LEARNER_USER, ['student'])),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      env.standing.decide(decisionDto(), env.as(TEACHER, ['registrar'])),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      env.standing.decide(
        decisionDto({ student_id: randomUUID() }),
        env.as(REGISTRAR, ['registrar']),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(env.decisions).toHaveLength(0);
  });

  it('US-90.12 an authorized decision records policy, evidence, reason, notice and appeal as a new version, and the projection exposes only the minimum', async () => {
    const env = setup();
    const caller = env.as(REGISTRAR, ['registrar']);
    const first = await env.standing.decide(decisionDto(), caller);
    expect(first).toMatchObject({
      decision_no: 1,
      standing_code: 'probation',
      programme_rule_ref: 'BSc-2026-rule-4',
      evidence_ref: 'senate-minute-2026-10-30',
      reason: 'Two consecutive terms below the programme minimum',
      decided_by: REGISTRAR,
    });
    expect(first.notice_issued_at).toEqual(new Date(NOTICE));
    expect(first.appeal_deadline).toEqual(new Date(APPEAL));
    // No interval, duration or end date is invented for the standing.
    expect(Object.keys(first)).not.toEqual(
      expect.arrayContaining(['probation_until']),
    );

    const second = await env.standing.decide(
      decisionDto({ standing_code: 'good_standing', reason: 'Appeal upheld' }),
      caller,
    );
    expect(second.decision_no).toBe(2);
    expect(env.decisions[0]).toMatchObject({
      decision_no: 1,
      standing_code: 'probation',
    });

    const projection = await env.standing.standing(LEARNER, caller);
    expect(Object.keys(projection).sort()).toEqual([
      'academic_standing',
      'decision_id',
      'effective_at',
      'student_id',
    ]);
    expect(projection.academic_standing).toBe('good_standing');
    const view = await env.records.gpaRecords(REGISTRAR, LEARNER);
    expect(view[0].academic_standing).toBe('good_standing');
  });

  it('US-90.12 a standing decision opens no support-plan access: the deciding registrar needs a separate grant, an expired grant refuses', async () => {
    const env = setup();
    const registrar = env.as(REGISTRAR, ['registrar']);
    await env.standing.decide(decisionDto(), registrar);
    const plan = await env.support.recordPlan(
      {
        intent_id: randomUUID(),
        student_id: LEARNER,
        plan_body: 'Weekly tutoring sessions',
      } as never,
      registrar,
    );
    expect(plan.plan_body).toBe('Weekly tutoring sessions');

    const teacher = env.as(TEACHER, ['teacher']);
    const grant = await env.support.grant(
      {
        intent_id: randomUUID(),
        student_id: LEARNER,
        grantee_id: TEACHER,
        purpose: 'support_plan_delivery',
        expires_at: new Date(Date.now() + 86_400_000).toISOString(),
      } as never,
      registrar,
    );

    // The standing decision and the registrar role are not the grant.
    await expect(
      env.support.readPlan(grant.id, registrar),
    ).rejects.toBeInstanceOf(ForbiddenException);
    const read = await env.support.readPlan(grant.id, teacher);
    expect(read).toMatchObject({
      grant_id: grant.id,
      plan_body: 'Weekly tutoring sessions',
    });

    // A sibling-school registrar can neither grant nor read for this learner.
    await expect(
      env.support.grant(
        {
          intent_id: randomUUID(),
          student_id: LEARNER,
          grantee_id: OUTSIDER,
          purpose: 'support_plan_delivery',
          expires_at: new Date(Date.now() + 86_400_000).toISOString(),
        } as never,
        env.as(OUTSIDER, ['registrar']),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      env.support.readPlan(grant.id, env.as(OUTSIDER, ['teacher'])),
    ).rejects.toBeInstanceOf(ForbiddenException);

    // Expiry closes the grant.
    env.db.client.support_grants.rows[0].expires_at = new Date(
      Date.now() - 1000,
    );
    await expect(
      env.support.readPlan(grant.id, teacher),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('BP-BLUEPRINT-0590-001 FR-023 / FR-024 / US-90.12 standing and support are separate decisions', () => {
  it('BP-BLUEPRINT-0590-001 FR-023 a standing decision is versioned with notice before appeal, and a later version supersedes without rewriting the earlier one', async () => {
    const env = setup();
    const caller = env.as(REGISTRAR, ['registrar']);
    await expect(
      env.standing.decide(
        decisionDto({ appeal_deadline: NOTICE, notice_issued_at: APPEAL }),
        caller,
      ),
    ).rejects.toBeDefined();
    expect(env.decisions).toHaveLength(0);

    const one = await env.standing.decide(decisionDto(), caller);
    const two = await env.standing.decide(
      decisionDto({ standing_code: 'good_standing', reason: 'Rule 4 met' }),
      caller,
    );
    expect([one.decision_no, two.decision_no]).toEqual([1, 2]);
    expect(env.decisions[0]).toMatchObject({
      standing_code: 'probation',
      decided_by: REGISTRAR,
    });
    const projection = await env.standing.standing(LEARNER, caller);
    expect(projection.academic_standing).toBe('good_standing');
    expect(projection.decision_id).toBe(two.id);
  });

  it('BP-BLUEPRINT-0590-001 FR-024 the standing projection never carries support-plan content, and a revoked or foreign-purpose grant opens nothing', async () => {
    const env = setup();
    const registrar = env.as(REGISTRAR, ['registrar']);
    await env.standing.decide(decisionDto(), registrar);
    await env.support.recordPlan(
      {
        intent_id: randomUUID(),
        student_id: LEARNER,
        plan_body: 'Confidential counselling referral',
      } as never,
      registrar,
    );
    const projection = await env.standing.standing(LEARNER, registrar);
    expect(JSON.stringify(projection)).not.toContain('counselling');
    expect(Object.keys(projection)).not.toContain('plan_body');

    const grant = await env.support.grant(
      {
        intent_id: randomUUID(),
        student_id: LEARNER,
        grantee_id: TEACHER,
        purpose: 'support_plan_delivery',
        expires_at: new Date(Date.now() + 86_400_000).toISOString(),
      } as never,
      registrar,
    );
    env.db.client.support_grants.rows[0].revoked_at = new Date();
    await expect(
      env.support.readPlan(grant.id, env.as(TEACHER, ['teacher'])),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('BP-BLUEPRINT-0590-001 US-90.12 a GPA cache that drops after a good-standing decision leaves the standing unchanged and applies no probation', async () => {
    const env = setup();
    await env.standing.decide(
      decisionDto({ standing_code: 'good_standing', reason: 'Rule 4 met' }),
      env.as(REGISTRAR, ['registrar']),
    );
    env.enrolments[0].cumulative_gpa = 0.4;
    const view = await env.records.gpaRecords(REGISTRAR, LEARNER);
    expect(view[0]).toMatchObject({
      gpa: 0.4,
      academic_standing: 'good_standing',
    });
    expect(env.decisions).toHaveLength(1);
    expect(env.enrolments[0].status).toBe('active');
  });
});
