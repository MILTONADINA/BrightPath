/**
 * Follow-up 1 of F-1 (docs/evidence/authz-grade-release-routes-20261128.md,
 * "Follow-ups: GPA, notifications, export").
 *
 * A GPA is derived from grades, and feature 01 FR-014 says no learner or
 * guardian sees a grade through BrightPath in the first profile. So the GPA
 * reads (`GET /grades/me/gpa`, `/grades/students/:studentId/gpa`,
 * `/grades/students/:studentId/gpa/current`) refuse a learner-only (student,
 * guardian or payer) session with the F-1 guard before ParentChildGuard and
 * before any read, until the published model offers a GPA computed from
 * published grades only. Staff with the role are unchanged.
 */
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { GradesAcademicStandingController } from './grades-academic-standing.controller';
import { GradesAcademicStandingService } from './grades-academic-standing.service';
import { LearnerGradeChannelClosedGuard } from './learner-grade-channel.guard';

const GPA_HANDLERS = ['myGpaRecords', 'gpaRecords', 'currentGpa'] as const;

type Proto = Record<string, (...args: unknown[]) => unknown>;

function guardsOf(handler: string): unknown[] {
  const proto: Proto = GradesAcademicStandingController.prototype as never;
  return Reflect.getMetadata(GUARDS_METADATA, proto[handler]) ?? [];
}

function context(req: Record<string, unknown>): ExecutionContext {
  return { switchToHttp: () => ({ getRequest: () => req }) } as never;
}

/** Runs the route's FIRST guard, the one that decides before any read. */
function firstGuardOutcome(handler: string, req: Record<string, unknown>) {
  const First = guardsOf(handler)[0] as new () => CanActivate;
  try {
    return { passed: new First().canActivate(context(req)) };
  } catch (error) {
    const refusal = error as { getStatus(): number; getResponse(): unknown };
    return { status: refusal.getStatus(), body: refusal.getResponse() };
  }
}

describe('FR-014 GPA reads: no learner, guardian or payer GPA in the first profile', () => {
  it.each(GPA_HANDLERS)(
    '%s lists LearnerGradeChannelClosedGuard first, before ParentChildGuard',
    (handler) => {
      const guards = guardsOf(handler);
      expect(guards[0]).toBe(LearnerGradeChannelClosedGuard);
      const parentChild = guards.indexOf(ParentChildGuard);
      expect(parentChild === -1 || parentChild > 0).toBe(true);
    },
  );

  const learnerSessions: Array<[string, Record<string, unknown>]> = [
    ['student', { authorizedRoles: ['student'] }],
    ['guardian', { authorizedRoles: ['parent'] }],
    // A payer reaches these routes holding only the parent role.
    ['payer (parent role only, via userRoles)', { userRoles: ['parent'] }],
    ['guardian and student', { authorizedRoles: ['parent', 'student'] }],
  ];

  it.each(
    GPA_HANDLERS.flatMap((handler) =>
      learnerSessions.map(([label, session]) => [handler, label, session]),
    ) as Array<[string, string, Record<string, unknown>]>,
  )(
    '%s refuses a %s session with OPERATION.NOT_PERMITTED, the same body for every target',
    (handler, _label, session) => {
      const outcomes = ['learner-own', 'learner-other', 'missing'].map(
        (studentId) =>
          firstGuardOutcome(handler, { ...session, params: { studentId } }),
      );
      expect(outcomes[0]).toEqual({
        status: 403,
        body: expect.objectContaining({ code: 'OPERATION.NOT_PERMITTED' }),
      });
      for (const outcome of outcomes) expect(outcome).toEqual(outcomes[0]);
      expect(JSON.stringify(outcomes[0])).not.toContain('learner-');
    },
  );

  it.each([
    ['teacher', ['teacher']],
    ['HOD', ['hod']],
    ['registrar', ['registrar']],
    ['administrator', ['admin']],
    ['staff member who is also a guardian', ['parent', 'teacher']],
  ])(
    'staff unchanged: a %s session passes the first guard of the staff GPA reads',
    (_label, roles) => {
      for (const handler of ['gpaRecords', 'currentGpa']) {
        expect(firstGuardOutcome(handler, { authorizedRoles: roles })).toEqual({
          passed: true,
        });
      }
    },
  );

  it('staff unchanged: the staff GPA service read still returns the stored GPA', async () => {
    const programRows = jest
      .fn()
      .mockResolvedValue([
        { id: 'spe-1', cumulative_gpa: '3.456', total_credits_earned: 30 },
      ]);
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      student_program_enrollments: { findMany: programRows },
      academic_standing_decisions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    const service = new GradesAcademicStandingService(prisma as never);
    const rows = await service.gpaRecords('staff-1', 'learner-own');
    expect(rows).toEqual([
      expect.objectContaining({ id: 'spe-1', gpa: 3.46, credits: 30 }),
    ]);
    const current = await service.currentGpa('staff-1', 'learner-own');
    expect(current).toHaveLength(1);
    expect(programRows.mock.calls[1][0].where).toMatchObject({
      status: 'active',
    });
  });
});
