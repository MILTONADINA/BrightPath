import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ActivitiesMediaService } from './activities-media.service';
import { ErrorCode } from '../common/errors/error-codes';

const scope = { tenantId: 't1', organizationId: 'o1' } as never;
const input = {
  learner_id: 'l1',
  media_object_id: 'm1',
  audience: 'family',
  intent_id: 'i1',
} as never;

function build(
  overrides: {
    prisma?: Record<string, unknown>;
    facts?: Record<string, unknown>;
  } = {},
) {
  const facts = {
    learnerExistsInLeaf: jest.fn().mockResolvedValue(true),
    readConsent: jest.fn().mockResolvedValue({
      state: 'GRANTED',
      consentRef: 'c',
      checkedAt: new Date(),
      grantedAudience: 'family',
    }),
    readMediaScan: jest.fn().mockResolvedValue('USABLE'),
    ...overrides.facts,
  };
  const pubs = {
    findFirst: jest.fn().mockResolvedValue(null),
    ...(overrides.prisma as object),
  };
  const prisma = {
    activity_media_publications: pubs,
    $transaction: jest.fn(),
    audit_logs: { create: jest.fn() },
  };
  return {
    service: new ActivitiesMediaService(prisma as never, facts as never),
    prisma,
    facts,
    pubs,
  };
}

describe('ActivitiesMediaService publish', () => {
  it('refuses a learner outside the leaf before reading anything else', async () => {
    const { service, facts, pubs } = build({
      facts: { learnerExistsInLeaf: jest.fn().mockResolvedValue(false) },
    });
    await expect(service.publish(scope, 'u1', input)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(pubs.findFirst).not.toHaveBeenCalled();
    expect(facts.readConsent).not.toHaveBeenCalled();
  });

  it('replays the same intent and conflicts when it targets another image or learner', async () => {
    const row = {
      id: 'p1',
      state: 'PUBLISHED',
      media_object_id: 'm1',
      learner_id: 'l1',
      audience: 'family',
      published_by: 'u1',
    };
    const { service, pubs } = build({
      prisma: { findFirst: jest.fn().mockResolvedValue(row) },
    });
    await expect(service.publish(scope, 'u1', input)).resolves.toEqual({
      media_publication_id: 'p1',
      state: 'PUBLISHED',
    });
    expect(pubs.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: 't1', organization_id: 'o1', intent_id: 'i1' },
    });
    await expect(
      service.publish(scope, 'u1', {
        ...(input as object),
        media_object_id: 'other',
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.ACTIVITY_INTENT_CONFLICT });
    await expect(service.publish(scope, 'u2', input)).rejects.toMatchObject({
      code: ErrorCode.ACTIVITY_INTENT_CONFLICT,
    });
    await expect(
      service.publish(scope, 'u1', {
        ...(input as object),
        audience: 'public',
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.ACTIVITY_INTENT_CONFLICT });
  });

  it('maps a duplicate publication race to already-exists and rethrows other errors', async () => {
    const dup = new Prisma.PrismaClientKnownRequestError('dup', {
      code: 'P2002',
      clientVersion: 'x',
    });
    const a = build();
    a.prisma.$transaction.mockRejectedValue(dup);
    await expect(a.service.publish(scope, 'u1', input)).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_ALREADY_EXISTS,
    });
    const other = new Error('down');
    const b = build();
    b.prisma.$transaction.mockRejectedValue(other);
    await expect(b.service.publish(scope, 'u1', input)).rejects.toBe(other);
  });
});

describe('ActivitiesMediaService withdraw', () => {
  it('requires a publication in the leaf that is still published', async () => {
    const missing = build();
    await expect(
      missing.service.withdraw(scope, 'u1', 'p1', 'why', 'i2'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(missing.pubs.findFirst.mock.calls[0][0].where).toEqual({
      id: 'p1',
      tenant_id: 't1',
      organization_id: 'o1',
    });
    const withdrawn = build({
      prisma: {
        findFirst: jest.fn().mockResolvedValue({ state: 'WITHDRAWN' }),
      },
    });
    await expect(
      withdrawn.service.withdraw(scope, 'u1', 'p1', 'why', 'i2'),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_ALREADY_EXISTS,
    });
    expect(withdrawn.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('aborts when the state flip lost a race (no row moved)', async () => {
    const { service, prisma } = build({
      prisma: {
        findFirst: jest.fn().mockResolvedValue({ state: 'PUBLISHED' }),
      },
    });
    const tx = {
      activity_media_publications: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
      audit_logs: { create: jest.fn() },
    };
    prisma.$transaction.mockImplementation((fn: (t: unknown) => unknown) =>
      fn(tx),
    );
    await expect(
      service.withdraw(scope, 'u1', 'p1', 'why', 'i2'),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_ALREADY_EXISTS,
    });
    expect(
      tx.activity_media_publications.updateMany.mock.calls[0][0].where,
    ).toEqual({
      id: 'p1',
      tenant_id: 't1',
      organization_id: 'o1',
      state: 'PUBLISHED',
    });
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });
});
