import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  assertGpaSourceUnchanged,
  type GpaGenerationIdentity,
} from './gpa-projection-source-mismatch.helper';

const identity: GpaGenerationIdentity = {
  tenantId: 'tenant-test-1',
  studentId: 'student-1',
  intentId: 'idem-test-1',
  original: {
    ruleVersionNo: 1,
    address: 'addr-a',
    sourceCount: 2,
    summary: { gpa: '3' } as never,
  },
};

const same = {
  generation: {
    ruleVersionNo: 1,
    address: 'addr-a',
    sourceCount: 2,
    summary: {} as never,
  },
};

describe('assertGpaSourceUnchanged', () => {
  const prisma = {
    gpa_projections: { findFirst: jest.fn().mockResolvedValue(null) },
  };

  it('returns when the refreeze matches the original generation', async () => {
    await expect(
      assertGpaSourceUnchanged(prisma as never, identity, async () => same),
    ).resolves.toBeUndefined();
    expect(prisma.gpa_projections.findFirst).not.toHaveBeenCalled();
  });

  it('throws a source mismatch naming the retained projection', async () => {
    prisma.gpa_projections.findFirst.mockResolvedValueOnce({
      id: 'proj-1',
      version_no: 4,
      content_address: 'addr-old',
    });
    await expect(
      assertGpaSourceUnchanged(prisma as never, identity, async () => ({
        generation: {
          ruleVersionNo: 2,
          address: 'addr-b',
          sourceCount: 1,
          summary: {} as never,
        },
      })),
    ).rejects.toBeInstanceOf(ConflictException);
    const where = prisma.gpa_projections.findFirst.mock.calls[0][0].where;
    expect(where).toEqual({
      tenant_id: 'tenant-test-1',
      student_id: 'student-1',
    });
  });

  it('treats an incomplete rule as a mismatch and rethrows other errors', async () => {
    await expect(
      assertGpaSourceUnchanged(prisma as never, identity, async () => {
        throw new UnprocessableEntityException({ code: 'GPA.RULE.INCOMPLETE' });
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      assertGpaSourceUnchanged(prisma as never, identity, async () => {
        throw new UnprocessableEntityException('plain');
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      assertGpaSourceUnchanged(prisma as never, identity, async () => {
        throw new Error('store-down');
      }),
    ).rejects.toThrow('store-down');
  });
});
