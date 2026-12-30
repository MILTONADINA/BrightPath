import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { UniversityExamConflictsService } from './university-exam-conflicts.service';

const ctx = {
  tenantId: 't1',
  userId: 'u1',
  organizationScope: { tenantWide: false, organizationIds: ['s1'] },
} as never;
const dto = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: 'i1',
    organization_id: 's1',
    declared_user_id: 'du1',
    conflict_kind: 'family',
    reason: '  relative  ',
    ...over,
  }) as never;
const stored = (over: Record<string, unknown> = {}) => ({
  registration_id: 'reg1',
  organization_id: 's1',
  declared_user_id: 'du1',
  conflict_kind: 'family',
  ...over,
});

function setup() {
  const tx = {
    university_exam_conflict_declarations: { create: jest.fn() },
    security_audit_log: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    university_exam_conflict_declarations: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: 's1' }) },
    university_exam_registrations: {
      findFirst: jest.fn().mockResolvedValue({ id: 'reg1' }),
    },
  };
  return {
    tx,
    prisma,
    svc: new UniversityExamConflictsService(prisma as never),
  };
}

describe('UniversityExamConflictsService.declareConflict', () => {
  it('refuses a school outside the caller scope before reading anything', async () => {
    const { prisma, svc } = setup();
    await expect(
      svc.declareConflict(ctx, 'reg1', dto({ organization_id: 'other' })),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(
      prisma.university_exam_conflict_declarations.findFirst,
    ).not.toHaveBeenCalled();
  });

  it('is not found when the school or the registration is missing in this tenant', async () => {
    const { prisma, svc } = setup();
    prisma.organizations.findFirst.mockResolvedValue(null);
    await expect(
      svc.declareConflict(ctx, 'reg1', dto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.organizations.findFirst.mock.calls[0][0].where).toEqual({
      id: 's1',
      tenant_id: 't1',
    });
    prisma.organizations.findFirst.mockResolvedValue({ id: 's1' });
    prisma.university_exam_registrations.findFirst.mockResolvedValue(null);
    await expect(
      svc.declareConflict(ctx, 'reg1', dto()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      prisma.university_exam_registrations.findFirst.mock.calls[0][0].where,
    ).toEqual({ id: 'reg1', tenant_id: 't1' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('records the declaration with a trimmed reason and a security audit row', async () => {
    const { tx, svc } = setup();
    tx.university_exam_conflict_declarations.create.mockResolvedValue({
      id: 'c1',
    });
    await expect(svc.declareConflict(ctx, 'reg1', dto())).resolves.toEqual({
      id: 'c1',
    });
    expect(
      tx.university_exam_conflict_declarations.create.mock.calls[0][0].data,
    ).toEqual({
      tenant_id: 't1',
      organization_id: 's1',
      registration_id: 'reg1',
      declared_user_id: 'du1',
      conflict_kind: 'family',
      reason: 'relative',
      recorded_by: 'u1',
      intent_id: 'i1',
    });
    expect(tx.security_audit_log.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: 't1',
      event_type: 'university.exam_conflict.declared',
      metadata: { conflict_kind: 'family' },
    });
  });

  it('replays an identical declaration and refuses any differing field under the same intent', async () => {
    const { prisma, svc } = setup();
    prisma.university_exam_conflict_declarations.findFirst.mockResolvedValue(
      stored(),
    );
    await expect(
      svc.declareConflict(ctx, 'reg1', dto()),
    ).resolves.toMatchObject({ registration_id: 'reg1' });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    for (const diff of [
      { registration_id: 'reg2' },
      { organization_id: 's9' },
      { declared_user_id: 'x' },
      { conflict_kind: 'financial' },
    ]) {
      prisma.university_exam_conflict_declarations.findFirst.mockResolvedValue(
        stored(diff),
      );
      await expect(
        svc.declareConflict(ctx, 'reg1', dto()),
      ).rejects.toBeInstanceOf(ConflictException);
    }
  });

  it('on a unique race returns the winner, conflicts for a different winner, and rethrows when none is found', async () => {
    const { tx, prisma, svc } = setup();
    tx.university_exam_conflict_declarations.create.mockRejectedValue({
      code: 'P2002',
    });
    prisma.university_exam_conflict_declarations.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(stored());
    await expect(
      svc.declareConflict(ctx, 'reg1', dto()),
    ).resolves.toMatchObject({ declared_user_id: 'du1' });
    prisma.university_exam_conflict_declarations.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(stored({ conflict_kind: 'x' }));
    await expect(
      svc.declareConflict(ctx, 'reg1', dto()),
    ).rejects.toBeInstanceOf(ConflictException);
    prisma.university_exam_conflict_declarations.findFirst.mockResolvedValue(
      null,
    );
    await expect(svc.declareConflict(ctx, 'reg1', dto())).rejects.toEqual({
      code: 'P2002',
    });
    const boom = new Error('boom');
    tx.university_exam_conflict_declarations.create.mockRejectedValue(boom);
    await expect(svc.declareConflict(ctx, 'reg1', dto())).rejects.toBe(boom);
  });
});
