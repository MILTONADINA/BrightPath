import { Prisma } from '@prisma/client';
import { ServiceUnavailableException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertSameIntent,
  isIndeterminateFailure,
  isUniqueViolation,
  journeyDigest,
  journeyIdempotencyKey,
  journeyNotFound,
  journeyPageSize,
  requireBoundedAudience,
  resolveJourneyAssignment,
  resolveJourneyLearner,
} from './lms-assignment-journey.helper';

describe('lms assignment journey helper edges', () => {
  it('canonicalises dates, arrays and objects in the digest', () => {
    const digest = journeyDigest({
      when: new Date('2026-01-01T00:00:00.000Z'),
      items: [1, { b: 2, a: undefined }],
      n: null,
    });
    expect(digest).toHaveLength(64);
    expect(journeyDigest({ a: 1 })).not.toBe(journeyDigest([1]));
  });

  it('classifies prisma failures and page bounds', () => {
    const unique = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 't',
    });
    const lost = new Prisma.PrismaClientKnownRequestError('down', {
      code: 'P1001',
      clientVersion: 't',
    });
    const unknown = new Prisma.PrismaClientUnknownRequestError('lost', {
      clientVersion: 't',
    });
    expect(isUniqueViolation(unique)).toBe(true);
    expect(isUniqueViolation(lost)).toBe(false);
    expect(isIndeterminateFailure(unknown)).toBe(true);
    expect(isIndeterminateFailure(lost)).toBe(true);
    expect(isIndeterminateFailure(unique)).toBe(false);
    expect(journeyPageSize(undefined)).toBeGreaterThan(0);
    expect(journeyPageSize(Number.NaN)).toBeGreaterThan(0);
    expect(journeyPageSize(0.2)).toBe(1);
    expect(journeyIdempotencyKey('  short ', 'idem-test-1')).toBe(
      'intent:idem-test-1',
    );
    expect(journeyIdempotencyKey('idem-test-1', 'other')).toBe('idem-test-1');
    expect(journeyNotFound().code).toBe(ErrorCode.LMS_ASSIGNMENT_NOT_FOUND);
  });

  it('conflicts on a reused intent and bounds the audience', () => {
    expect(() => assertSameIntent('a', 'b')).toThrow(
      expect.objectContaining({ code: ErrorCode.LMS_ASSIGNMENT_INTENT_REUSED }),
    );
    expect(() => assertSameIntent('a', 'a')).not.toThrow();
    expect(requireBoundedAudience([1])).toEqual([1]);
    expect(() =>
      requireBoundedAudience(Array.from({ length: 2001 }, (_, i) => i)),
    ).toThrow(ServiceUnavailableException);
  });

  it('hides a classless or foreign assignment and a missing learner', async () => {
    const prisma = {
      lms_assignments: { findFirst: jest.fn().mockResolvedValue(null) },
      students: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    await expect(
      resolveJourneyAssignment(prisma as never, 'tenant-1', 'asg-1'),
    ).rejects.toMatchObject({
      code: ErrorCode.LMS_ASSIGNMENT_NOT_FOUND,
    });
    prisma.lms_assignments.findFirst.mockResolvedValue({
      id: 'asg-1',
      class_id: 'class-1',
      classes: { tenant_id: 'other', organization_id: 'org-1' },
    });
    await expect(
      resolveJourneyAssignment(prisma as never, 'tenant-1', 'asg-1'),
    ).rejects.toMatchObject({
      code: ErrorCode.LMS_ASSIGNMENT_NOT_FOUND,
    });
    const scope = {
      tenantId: 'tenant-1',
      organizationId: 'org-1',
      classId: 'class-1',
    };
    await expect(
      resolveJourneyLearner(prisma as never, scope as never, 'user-1'),
    ).rejects.toMatchObject({
      code: ErrorCode.LMS_ASSIGNMENT_NOT_FOUND,
    });
    prisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
    await expect(
      resolveJourneyLearner(prisma as never, scope as never, 'user-1'),
    ).resolves.toEqual({ studentId: 'stu-1' });
    expect(prisma.students.findFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          profile_id: 'user-1',
        }),
      }),
    );
  });
});
