import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { AlumniChaptersService } from './alumni-chapters.service';
import { requestDigest } from './alumni-outcomes-intent.helper';

const ctx = {
  tenantId: 'tenant-1',
  organizationId: 'school-1',
  actorId: 'actor-1',
};
const chapter = {
  name: 'Nairobi',
  region_level: 'COUNTRY' as const,
  region_code: 'KE',
  international: false,
  purpose_grant_ref: 'purpose-1',
  cohort_grant_ref: 'cohort-1',
};
const digest = requestDigest(chapter);
const row = {
  id: 'chap-1',
  ...chapter,
  state: 'PENDING_APPROVAL',
  approval_ref: null,
  request_digest: digest,
};

import { directRun } from './alumni-outcomes.spec-helper';

describe('AlumniChaptersService edges', () => {
  it('replays a faithful create and recovers a unique race', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce({ ...row, request_digest: digest })
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row);
    const create = jest.fn().mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    const prisma = {
      alumni_chapters: { findFirst, create },
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) =>
        fn({
          alumni_chapters: { create },
          audit_logs: { create: jest.fn() },
        }),
      ),
    };
    const service = new AlumniChaptersService(prisma as never);
    const dto = {
      ...chapter,
      intent_id: 'idem-test-1',
      organization_id: 'school-1',
    };
    await expect(service.create(ctx, dto)).resolves.toMatchObject({
      id: 'chap-1',
      implementation: 'NOT_ACTIVE',
    });
    await expect(service.create(ctx, dto)).resolves.toMatchObject({
      id: 'chap-1',
    });
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-1',
        organization_id: 'school-1',
        intent_id: 'idem-test-1',
      },
      select: expect.any(Object),
    });
  });

  it('rethrows a non-unique create error and a race with no row', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const create = jest.fn().mockRejectedValue(new Error('db down'));
    const prisma = {
      alumni_chapters: { findFirst },
      $transaction: jest.fn(async () => {
        throw await create();
      }),
    };
    const service = new AlumniChaptersService(prisma as never);
    const dto = {
      ...chapter,
      intent_id: 'idem-test-1',
      organization_id: 'school-1',
    };
    await expect(service.create(ctx, dto)).rejects.toThrow('db down');
    prisma.$transaction.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    await expect(service.create(ctx, dto)).rejects.toBeInstanceOf(
      Prisma.PrismaClientKnownRequestError,
    );
  });

  it('approves only a pending chapter created by someone else', async () => {
    const current = { ...row, created_by: 'other' };
    const findFirst = jest.fn().mockResolvedValue(current);
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const tx = {
      alumni_chapters: { findFirst, updateMany },
      audit_logs: { create: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const service = new AlumniChaptersService(prisma as never);
    const dto = {
      organization_id: 'school-1',
      approval_ref: 'appr-1',
      intent_id: 'intent-1',
      reviewed_digest: digest,
    };
    await expect(
      service.approve(ctx, 'chap-1', dto, directRun),
    ).resolves.toMatchObject({
      state: 'APPROVED',
      implementation: 'APPROVED_NO_IMPLEMENTATION_CLAIM',
    });

    findFirst.mockResolvedValue(null);
    await expect(
      service.approve(ctx, 'missing', dto, directRun),
    ).rejects.toBeInstanceOf(DomainException);
    findFirst.mockResolvedValue({ ...current, created_by: ctx.actorId });
    await expect(
      service.approve(ctx, 'chap-1', dto, directRun),
    ).rejects.toBeInstanceOf(DomainException);
    findFirst.mockResolvedValue({
      ...current,
      state: 'APPROVED',
      approval_ref: 'appr-1',
    });
    await expect(
      service.approve(ctx, 'chap-1', dto, directRun),
    ).resolves.toMatchObject({
      state: 'APPROVED',
    });
    findFirst.mockResolvedValue({ ...current, request_digest: 'other' });
    await expect(
      service.approve(ctx, 'chap-1', dto, directRun),
    ).rejects.toMatchObject({ code: 'ALUMNI.OUTCOMES.VERSION_CONFLICT' });
    findFirst.mockResolvedValue(current);
    updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.approve(ctx, 'chap-1', dto, directRun),
    ).rejects.toBeInstanceOf(DomainException);
  });

  it('pages chapters and discloses the next cursor', async () => {
    const findMany = jest
      .fn()
      .mockResolvedValue([row, { ...row, id: 'chap-2' }]);
    const service = new AlumniChaptersService({
      alumni_chapters: { findMany },
    } as never);
    const page = await service.list(ctx, {
      organization_id: 'school-1',
      limit: 1,
      after: 'chap-0',
    } as never);
    expect(page.data).toHaveLength(1);
    expect(page.next_cursor).toBe('chap-1');
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 'tenant-1',
          organization_id: 'school-1',
          id: { gt: 'chap-0' },
        },
        take: 2,
      }),
    );
  });
});
