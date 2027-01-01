/**
 * FR-006 (BP-BLUEPRINT-0728-001): a regional chapter is separately approved
 * and uses only consented coarse location plus a cohort and purpose grant;
 * no projection silently creates membership or an implementation claim.
 */
import { ErrorCode } from '../common/errors/error-codes';
import { AlumniChaptersService } from './alumni-chapters.service';
import { chapterImplementationClaim } from './alumni-geography.helper';
import { CTX, directRun } from './alumni-outcomes.spec-helper';

const ROW = {
  id: 'ch-1',
  name: 'Nairobi',
  region_level: 'REGION',
  region_code: 'KE-30',
  international: false,
  state: 'PENDING_APPROVAL',
  approval_ref: null,
  request_digest: 'x',
};

describe('FR-006 chapters need separate approval and infer no members', () => {
  it('a new chapter is pending, not active, with zero inferred members', async () => {
    const tx = {
      alumni_chapters: { create: jest.fn().mockResolvedValue(ROW) },
      audit_logs: { create: jest.fn() },
    };
    const prisma = {
      alumni_chapters: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const service = new AlumniChaptersService(prisma as never);
    const res = await service.create(CTX, {
      organization_id: 'o-1',
      intent_id: 'i-1',
      name: 'Nairobi',
      region_level: 'REGION',
      region_code: 'KE-30',
      international: false,
      purpose_grant_ref: 'PG-1',
      cohort_grant_ref: 'CG-1',
    });
    expect(res).toMatchObject({
      state: 'PENDING_APPROVAL',
      implementation: 'NOT_ACTIVE',
      inferred_members: 0,
      wire_authority: false,
    });
    expect(tx.alumni_chapters.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: 't-1',
      organization_id: 'o-1',
      state: 'PENDING_APPROVAL',
    });
  });

  it('the creator cannot approve their own chapter', async () => {
    const tx = {
      alumni_chapters: {
        findFirst: jest.fn().mockResolvedValue({ ...ROW, created_by: 'u-1' }),
        updateMany: jest.fn(),
      },
      audit_logs: { create: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const service = new AlumniChaptersService(prisma as never);
    await expect(
      service.approve(
        CTX,
        'ch-1',
        {
          organization_id: 'o-1',
          approval_ref: 'AP-1',
          intent_id: 'intent-1',
          reviewed_digest: 'digest',
        },
        directRun,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ALUMNI_CHAPTER_APPROVAL_REQUIRED,
    });
    expect(tx.alumni_chapters.updateMany).not.toHaveBeenCalled();
  });

  it('approval by another actor still makes no implementation claim', () => {
    expect(
      chapterImplementationClaim({ state: 'APPROVED', approval_ref: 'AP-1' }),
    ).toBe('APPROVED_NO_IMPLEMENTATION_CLAIM');
    expect(
      chapterImplementationClaim({ state: 'APPROVED', approval_ref: null }),
    ).toBe('NOT_ACTIVE');
  });

  it('chapter lists are bounded and leaf-scoped', async () => {
    const prisma = {
      alumni_chapters: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const service = new AlumniChaptersService(prisma as never);
    await service.list(CTX, { organization_id: 'o-1', limit: 500 });
    const args = prisma.alumni_chapters.findMany.mock.calls[0][0];
    expect(args.take).toBe(101);
    expect(args.where).toEqual({ tenant_id: 't-1', organization_id: 'o-1' });
  });
});
