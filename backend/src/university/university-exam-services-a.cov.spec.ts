import { ConflictException, NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { UniversityExamAccommodationService } from './university-exam-accommodation.service';
import { UniversityExamInvigilatorLifecycleService } from './university-exam-invigilator-lifecycle.service';
import { UniversityExamInvigilatorPolicyService } from './university-exam-invigilator-policy.service';
import { UniversityExamResultMarksService } from './university-exam-result-marks.service';
import * as transitionHelper from './university-exam-invigilator-transition.helper';

jest.mock('./university-exam-invigilator-transition.helper');
jest.mock('./university-exam-invigilator-lifecycle.helper', () => ({
  assertInvigilatorTransition: jest.fn(),
}));

const ctx = {
  tenantId: 't',
  userId: 'u',
  roleRows: [],
  organizationScope: { tenantWide: true, organizationIds: [] },
} as never;
const p2002 = Object.assign(new Error('dup'), { code: 'P2002' });
const withTx = (prisma: Record<string, any>) => {
  prisma.$transaction = jest.fn((fn: (t: unknown) => unknown) => fn(prisma));
  return prisma;
};

describe('UniversityExamAccommodationService races', () => {
  const dto = {
    intent_id: 'i',
    expected_version: 0,
    decision_status: 'granted',
    operational_adjustments: [],
    reason: ' r ',
  } as never;
  const mk = () => {
    const prisma = withTx({
      university_exam_registrations: {
        findFirst: jest.fn().mockResolvedValue({ id: 'r1' }),
      },
      university_exam_accommodation_decisions: {
        findFirst: jest.fn(),
        create: jest.fn(),
      },
    });
    return {
      prisma,
      svc: new UniversityExamAccommodationService(prisma as never),
    };
  };

  it('on a unique race returns the winner for the same decision', async () => {
    const { prisma, svc } = mk();
    const d = prisma.university_exam_accommodation_decisions;
    d.findFirst
      .mockResolvedValueOnce(null) // replay
      .mockResolvedValueOnce(null) // latest
      .mockResolvedValueOnce({
        registration_id: 'r1',
        decision_status: 'granted',
      }); // winner
    d.create.mockRejectedValue(p2002);
    expect(await svc.recordDecision(ctx, 'r1', dto)).toMatchObject({
      registration_id: 'r1',
    });
    expect(d.findFirst.mock.calls[2][0].where).toEqual({
      tenant_id: 't',
      intent_id: 'i',
    });
  });

  it('on a unique race with no winner the caller must re-read', async () => {
    const { prisma, svc } = mk();
    const d = prisma.university_exam_accommodation_decisions;
    d.findFirst.mockResolvedValue(null);
    d.create.mockRejectedValue(p2002);
    await expect(svc.recordDecision(ctx, 'r1', dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('refuses an intent reused for another registration or status', async () => {
    const { prisma, svc } = mk();
    prisma.university_exam_accommodation_decisions.findFirst.mockResolvedValue({
      registration_id: 'other',
      decision_status: 'granted',
    });
    await expect(svc.recordDecision(ctx, 'r1', dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
    prisma.university_exam_accommodation_decisions.findFirst.mockResolvedValue({
      registration_id: 'r1',
      decision_status: 'denied',
    });
    await expect(svc.recordDecision(ctx, 'r1', dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});

describe('UniversityExamInvigilatorLifecycleService', () => {
  const row = {
    id: 'inv1',
    tenant_id: 't',
    lifecycle_version: 3,
    lifecycle_status: 'assigned',
  };
  const mk = () => {
    const prisma = {
      university_exam_invigilators: {
        findFirst: jest.fn().mockResolvedValue(row),
      },
      university_exam_invigilator_transitions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    return {
      prisma,
      svc: new UniversityExamInvigilatorLifecycleService(prisma as never),
    };
  };
  const dto = {
    intent_id: 'i',
    to_status: 'confirmed',
    reason: 'r',
    expected_version: 3,
  } as never;

  it('replays an identical transition intent and refuses a mismatched one', async () => {
    const { prisma, svc } = mk();
    const stored = {
      invigilator_id: 'inv1',
      to_status: 'confirmed',
      operation: 'transition',
      actor_user_id: ctx.userId,
      reason: 'r',
      base_version: 3,
    };
    prisma.university_exam_invigilator_transitions.findFirst.mockResolvedValue(
      stored,
    );
    expect(await svc.transition(ctx, 'inv1', dto)).toBe(stored);
    prisma.university_exam_invigilator_transitions.findFirst.mockResolvedValue({
      ...stored,
      to_status: 'declined',
    });
    await expect(svc.transition(ctx, 'inv1', dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(
      prisma.university_exam_invigilator_transitions.findFirst.mock.calls[0][0]
        .where,
    ).toEqual({ tenant_id: 't', intent_id: 'i' });
  });

  it('after a unique race returns the winner, or rethrows when none exists', async () => {
    const { prisma, svc } = mk();
    const record = transitionHelper.recordInvigilatorTransition as jest.Mock;
    record.mockRejectedValue(p2002);
    const winner = {
      invigilator_id: 'inv1',
      to_status: 'confirmed',
      operation: 'transition',
      actor_user_id: ctx.userId,
      reason: 'r',
      base_version: 3,
    };
    prisma.university_exam_invigilator_transitions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(winner);
    expect(await svc.transition(ctx, 'inv1', dto)).toBe(winner);
    prisma.university_exam_invigilator_transitions.findFirst.mockResolvedValue(
      null,
    );
    await expect(svc.transition(ctx, 'inv1', dto)).rejects.toBe(p2002);
    const boom = new Error('boom');
    record.mockRejectedValue(boom);
    await expect(svc.transition(ctx, 'inv1', dto)).rejects.toBe(boom);
  });

  it('correct replays, and only the latest non-replacement transition can be corrected', async () => {
    const { prisma, svc } = mk();
    const t = prisma.university_exam_invigilator_transitions;
    const cdto = {
      intent_id: 'i',
      corrects_transition_id: 'tr1',
      reason: 'r',
      expected_version: 3,
    } as never;
    const stored = {
      invigilator_id: 'inv1',
      to_status: 'assigned',
      operation: 'correct',
      actor_user_id: ctx.userId,
      reason: 'r',
      base_version: 3,
    };
    t.findFirst.mockResolvedValueOnce(stored);
    expect(await svc.correct(ctx, 'inv1', cdto)).toBe(stored);
    t.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'other', operation: 'transition' });
    await expect(svc.correct(ctx, 'inv1', cdto)).rejects.toThrow(
      'Only the latest transition',
    );
    t.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'tr1', operation: 'replace' });
    await expect(svc.correct(ctx, 'inv1', cdto)).rejects.toThrow(
      'replacement cannot be corrected',
    );
    (
      transitionHelper.recordInvigilatorTransition as jest.Mock
    ).mockResolvedValue({ id: 'done' });
    t.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({
      id: 'tr1',
      operation: 'transition',
      from_status: 'assigned',
    });
    expect(await svc.correct(ctx, 'inv1', cdto)).toEqual({ id: 'done' });
    expect(
      transitionHelper.recordInvigilatorTransition,
    ).toHaveBeenLastCalledWith(
      prisma,
      't',
      row,
      expect.objectContaining({
        operation: 'correct',
        toStatus: 'assigned',
        actorUserId: 'u',
        intentId: 'i',
      }),
    );
  });

  it('refuses a stale base version and an unknown assignment', async () => {
    const { prisma, svc } = mk();
    await expect(svc.loadAtVersion('t', 'inv1', 2)).rejects.toBeInstanceOf(
      ConflictException,
    );
    prisma.university_exam_invigilators.findFirst.mockResolvedValue(null);
    await expect(svc.loadAtVersion('t', 'inv1', 3)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(
      prisma.university_exam_invigilators.findFirst.mock.calls[0][0].where,
    ).toEqual({ id: 'inv1', tenant_id: 't' });
  });
});

describe('UniversityExamInvigilatorPolicyService', () => {
  const dto = {
    intent_id: 'i',
    acknowledgment_required: true,
    reason: ' r ',
  } as never;
  const mk = () => {
    const prisma = {
      university_exam_invigilator_policies: {
        findFirst: jest.fn(),
        create: jest.fn(),
      },
    };
    return {
      prisma,
      svc: new UniversityExamInvigilatorPolicyService(prisma as never),
    };
  };

  it('replays the same policy intent and refuses a different one', async () => {
    const { prisma, svc } = mk();
    const stored = { acknowledgment_required: true };
    prisma.university_exam_invigilator_policies.findFirst.mockResolvedValue(
      stored,
    );
    expect(await svc.setPolicy(ctx, dto)).toBe(stored);
    prisma.university_exam_invigilator_policies.findFirst.mockResolvedValue({
      acknowledgment_required: false,
    });
    await expect(svc.setPolicy(ctx, dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('appends the next version and maps a unique race to a re-read conflict', async () => {
    const { prisma, svc } = mk();
    const m = prisma.university_exam_invigilator_policies;
    m.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ policy_version: 4 });
    m.create.mockResolvedValue({ id: 'p' });
    await svc.setPolicy(ctx, dto);
    expect(m.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: 't',
      policy_version: 5,
      reason: 'r',
      recorded_by: 'u',
    });
    m.findFirst.mockResolvedValue(null);
    m.create.mockRejectedValue(p2002);
    await expect(svc.setPolicy(ctx, dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
    const boom = new Error('boom');
    m.create.mockRejectedValue(boom);
    await expect(svc.setPolicy(ctx, dto)).rejects.toBe(boom);
  });
});

describe('UniversityExamResultMarksService', () => {
  const dto = {
    intent_id: 'i',
    registration_id: 'r1',
    mark: '55.5',
    rubric_ref: 'rb',
    examined_version_ref: 'ev',
  } as never;
  const mk = () => {
    const prisma = withTx({
      university_exam_mark_entries: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      university_exam_grading_policies: {
        findFirst: jest.fn().mockResolvedValue({ policy_version: 1 }),
      },
      university_exam_registrations: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'r1', status: 'approved' }),
      },
      university_exam_script_keys: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      security_audit_log: { create: jest.fn() },
    });
    return {
      prisma,
      svc: new UniversityExamResultMarksService(prisma as never),
    };
  };

  it('returns a replayed mark without further reads', async () => {
    const { prisma, svc } = mk();
    prisma.university_exam_mark_entries.findFirst.mockResolvedValue({
      id: 'm0',
    });
    expect(await svc.enterMark(ctx, dto)).toEqual({ id: 'm0' });
    expect(
      prisma.university_exam_grading_policies.findFirst,
    ).not.toHaveBeenCalled();
  });

  it('404s for a registration outside the tenant and refuses unapproved ones', async () => {
    const { prisma, svc } = mk();
    prisma.university_exam_registrations.findFirst.mockResolvedValue(null);
    await expect(svc.enterMark(ctx, dto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(
      prisma.university_exam_registrations.findFirst.mock.calls[0][0].where,
    ).toEqual({ id: 'r1', tenant_id: 't' });
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: 'r1',
      status: 'pending',
    });
    await expect(svc.enterMark(ctx, dto)).rejects.toMatchObject({
      code: ErrorCode.STATE_CONFLICT,
    });
  });

  it('reuses an existing script key', async () => {
    const { prisma, svc } = mk();
    prisma.university_exam_script_keys.findFirst.mockResolvedValue({
      script_pseudonym: 'existing',
    });
    prisma.university_exam_mark_entries.create.mockResolvedValue({
      mark_version: 2,
    });
    await svc.enterMark(ctx, dto);
    expect(prisma.university_exam_script_keys.create).not.toHaveBeenCalled();
    expect(
      prisma.university_exam_mark_entries.create.mock.calls[0][0].data
        .script_pseudonym,
    ).toBe('existing');
  });

  it('creates the pseudonymous script key on first entry and a versioned mark', async () => {
    const { prisma, svc } = mk();
    prisma.university_exam_script_keys.create.mockResolvedValue({
      script_pseudonym: 'ps',
    });
    prisma.university_exam_mark_entries.create.mockResolvedValue({
      mark_version: 1,
    });
    expect(await svc.enterMark(ctx, dto)).toEqual({ mark_version: 1 });
    expect(
      prisma.university_exam_script_keys.create.mock.calls[0][0].data,
    ).toMatchObject({ tenant_id: 't', registration_id: 'r1', issued_by: 'u' });
    expect(
      prisma.university_exam_mark_entries.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: 't',
      mark_version: 1,
      script_pseudonym: 'ps',
      mark: '55.50',
      grader_user_id: 'u',
    });
    expect(prisma.security_audit_log.create).toHaveBeenCalled();
  });
});
