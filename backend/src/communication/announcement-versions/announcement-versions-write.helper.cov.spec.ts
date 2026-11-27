import { Prisma } from '@prisma/client';
import {
  appendAnnouncementVersion,
  publishVersionedAnnouncement,
} from './announcement-versions-write.helper';
import { announcementContentDigest } from './announcement-version-content.helper';
import { ErrorCode } from '../../common/errors/error-codes';

jest.mock('../../common/pending-schema.helper', () => {
  const actual = jest.requireActual('../../common/pending-schema.helper');
  return {
    ...actual,
    requireAppliedSchema: (_l: string, _m: unknown, fn: () => unknown) => fn(),
  };
});

const TENANT = 't1';
const ANN = 'a1';
const p2002 = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

const latest = {
  tenant_id: TENANT,
  organization_id: 'o1',
  announcement_id: ANN,
  version_no: 1,
  kind: 'PUBLISH',
  title: 'T',
  content: 'C',
  audience_ref: 'parents',
  target_class_id: null,
  effective_at: new Date('2026-11-13T07:00:00Z'),
  expires_at: null,
};

function digestFor(kind: string) {
  return announcementContentDigest({
    kind,
    title: latest.title,
    content: latest.content,
    audience_ref: latest.audience_ref,
    class_id: latest.target_class_id,
    effective_at: latest.effective_at,
    expires_at: latest.expires_at,
  } as never);
}

const pubInput = {
  tenantId: TENANT,
  authorId: 'u1',
  audience: { organizationId: 'o1', audienceRef: 'parents', classId: null },
  title: 'T',
  content: 'C',
  effectiveAt: latest.effective_at,
  expiresAt: null,
  intentId: 'i1',
} as never;

describe('announcement write helper race handling', () => {
  it('publish: a unique violation with a matching prior intent replays it', async () => {
    const prior = {
      ...latest,
      kind: 'PUBLISH',
      content_digest: digestFor('PUBLISH'),
    };
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(prior);
    const prisma = {
      announcement_versions: { findFirst },
      $transaction: jest.fn().mockRejectedValue(p2002()),
    };
    const result = await publishVersionedAnnouncement(
      prisma as never,
      pubInput,
    );
    expect(result).toEqual({ row: prior, replayed: true });
    expect(findFirst).toHaveBeenLastCalledWith({
      where: { tenant_id: TENANT, intent_id: 'i1' },
    });
  });

  it('publish: a unique violation with no prior intent rethrows the original error', async () => {
    const err = p2002();
    const prisma = {
      announcement_versions: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn().mockRejectedValue(err),
    };
    await expect(
      publishVersionedAnnouncement(prisma as never, pubInput),
    ).rejects.toBe(err);
  });

  it('publish: a non-unique failure is rethrown without a replay lookup', async () => {
    const err = new Error('boom');
    const findFirst = jest.fn().mockResolvedValue(null);
    const prisma = {
      announcement_versions: { findFirst },
      $transaction: jest.fn().mockRejectedValue(err),
    };
    await expect(
      publishVersionedAnnouncement(prisma as never, pubInput),
    ).rejects.toBe(err);
    expect(findFirst).toHaveBeenCalledTimes(1);
  });

  const lifeInput = {
    tenantId: TENANT,
    organizationIds: ['o1'],
    announcementId: ANN,
    actorId: 'u1',
    kind: 'WITHDRAWAL',
    baseVersion: 1,
    intentId: 'i2',
  } as never;

  it('lifecycle: unknown announcement is not found and is school-scoped', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    await expect(
      appendAnnouncementVersion(
        { announcement_versions: { findFirst } } as never,
        lifeInput,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESOURCE_NOT_FOUND });
    expect(findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: TENANT,
      announcement_id: ANN,
      organization_id: { in: ['o1'] },
    });
  });

  it('lifecycle: a lost race with no recorded intent is a stale-base conflict', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(latest)
      .mockResolvedValueOnce(null);
    const prisma = {
      announcement_versions: { findFirst },
      $transaction: jest.fn().mockRejectedValue(p2002()),
    };
    await expect(
      appendAnnouncementVersion(prisma as never, lifeInput),
    ).rejects.toMatchObject({
      code: ErrorCode.ANNOUNCEMENT_VERSION_STALE_BASE,
    });
  });

  it('lifecycle: a lost race whose intent matches replays the recorded row', async () => {
    const prior = {
      ...latest,
      kind: 'WITHDRAWAL',
      content_digest: digestFor('WITHDRAWAL'),
    };
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(latest)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(prior);
    const prisma = {
      announcement_versions: { findFirst },
      $transaction: jest.fn().mockRejectedValue(p2002()),
    };
    const result = await appendAnnouncementVersion(prisma as never, lifeInput);
    expect(result).toEqual({ row: prior, replayed: true });
  });

  it('lifecycle: other transaction errors propagate', async () => {
    const err = new Error('db');
    const prisma = {
      announcement_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(latest)
          .mockResolvedValueOnce(null),
      },
      $transaction: jest.fn().mockRejectedValue(err),
    };
    await expect(
      appendAnnouncementVersion(prisma as never, lifeInput),
    ).rejects.toBe(err);
  });

  it('lifecycle: a missing projection row aborts as a state conflict', async () => {
    const tx = {
      announcement_versions: {
        create: jest.fn().mockResolvedValue({ id: 'v2' }),
      },
      announcements: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      audit_logs: { create: jest.fn() },
    };
    const prisma = {
      announcement_versions: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(latest)
          .mockResolvedValueOnce(null),
      },
      $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
    };
    await expect(
      appendAnnouncementVersion(prisma as never, lifeInput),
    ).rejects.toMatchObject({
      code: ErrorCode.ANNOUNCEMENT_STATE_CONFLICT,
    });
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
    expect(tx.announcements.updateMany.mock.calls[0][0].where).toEqual({
      id: ANN,
      tenant_id: TENANT,
      organization_id: 'o1',
    });
  });
});
