/**
 * FR-001 (BP-ANNOUNCEMENT-001): publish, correct, withdraw and republish one
 * ordinary announcement with one authoritative version. Covers
 * BP-ANNOUNCEMENT-AC-001 and the release-admission denial of FR-018.
 */
const mockGate = { admitted: false, capable: false };
jest.mock(
  '../../common/capabilities/durable-process-release-comms.capabilities',
  () => {
    const actual = jest.requireActual(
      '../../common/capabilities/durable-process-release-comms.capabilities',
    );
    return {
      ...actual,
      authorizeDurableCommsOperation: (capability: string, roles: string[]) => {
        if (!mockGate.admitted)
          actual.assertDurableCommsOperationAdmitted(capability);
        if (!mockGate.capable)
          actual.assertDurableProcessCapability(capability, roles);
      },
    };
  },
);

import { AnnouncementVersionsService } from './announcement-versions.service';
import { ErrorCode } from '../../common/errors/error-codes';

const TENANT = '00000000-0000-4000-8000-000000000001';
const ORG = '00000000-0000-4000-8000-000000000a01';
const AUTHOR = '00000000-0000-4000-8000-000000000b01';
const ANN = '00000000-0000-4000-8000-000000000c01';
const actor = {
  id: AUTHOR,
  tenantId: TENANT,
  roles: ['admin'],
  roleRows: [{ role: 'admin', organization_id: ORG }],
};

function makeAnnouncementPrisma() {
  const versions: Record<string, unknown>[] = [];
  const prisma = {
    profiles: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: ORG }),
    },
    organizations: { findMany: jest.fn().mockResolvedValue([{ id: ORG }]) },
    classes: { findFirst: jest.fn().mockResolvedValue(null) },
    announcements: {
      create: jest.fn().mockResolvedValue({ id: ANN }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    announcement_versions: {
      findFirst: jest.fn().mockImplementation(({ where, orderBy }) => {
        const match = versions.filter(
          (v) =>
            (!where.intent_id || v.intent_id === where.intent_id) &&
            (!where.announcement_id ||
              v.announcement_id === where.announcement_id),
        );
        if (orderBy)
          match.sort(
            (a, b) => (b.version_no as number) - (a.version_no as number),
          );
        return Promise.resolve(match[0] ?? null);
      }),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockImplementation(({ data }) => {
        const row = {
          id: `v-${versions.length + 1}`,
          audience_estimate: null,
          audience_committed: 0,
          audience_excluded: 0,
          materialization_complete: false,
          created_at: new Date(),
          ...data,
        };
        versions.push(row);
        return Promise.resolve(row);
      }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn(),
    versions,
  };
  prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
    fn(prisma),
  );
  return prisma;
}

const publishDto = (overrides: Record<string, unknown> = {}) =>
  ({
    title: 'Sports day',
    content: 'Sports day is on Friday.',
    audience_ref: 'parents',
    effective_at: '2026-11-13T07:00:00.000Z',
    expires_at: '2026-11-20T07:00:00.000Z',
    intent_id: '00000000-0000-4000-8000-000000000d01',
    ...overrides,
  }) as never;

describe('FR-001 announcement versions', () => {
  beforeEach(() => {
    mockGate.admitted = true;
    mockGate.capable = true;
  });

  it('is denied by release admission before any domain read (LB-07-COMMS, FR-018)', async () => {
    mockGate.admitted = false;
    const prisma = makeAnnouncementPrisma();
    await expect(
      new AnnouncementVersionsService(prisma as never).publish(
        publishDto(),
        actor,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
    expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('is denied without the capability (no role is granted by default)', async () => {
    mockGate.capable = false;
    const prisma = makeAnnouncementPrisma();
    await expect(
      new AnnouncementVersionsService(prisma as never).publish(
        publishDto(),
        actor,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
  });

  it('publishes version 1 with the projection and an audit row in one transaction', async () => {
    const prisma = makeAnnouncementPrisma();
    const result = await new AnnouncementVersionsService(
      prisma as never,
    ).publish(publishDto(), actor);
    expect(result).toMatchObject({
      version: 1,
      kind: 'PUBLISH',
      replayed: false,
      author_id: AUTHOR,
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.announcements.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
          priority: 'normal',
          is_published: true,
        }),
      }),
    );
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'announcement.publish',
        school_id: ORG,
      }),
    });
  });

  it('a duplicate publication with the same intent keeps one version', async () => {
    const prisma = makeAnnouncementPrisma();
    const service = new AnnouncementVersionsService(prisma as never);
    await service.publish(publishDto(), actor);
    const again = await service.publish(publishDto(), actor);
    expect(again.replayed).toBe(true);
    expect(prisma.announcements.create).toHaveBeenCalledTimes(1);
    expect(prisma.versions).toHaveLength(1);
  });

  it('the same intent with different content is a conflict', async () => {
    const prisma = makeAnnouncementPrisma();
    const service = new AnnouncementVersionsService(prisma as never);
    await service.publish(publishDto(), actor);
    await expect(
      service.publish(publishDto({ content: 'Changed' }), actor),
    ).rejects.toMatchObject({
      code: ErrorCode.ANNOUNCEMENT_INTENT_CONFLICT,
    });
  });

  it('rejects an expiry at or before the effective time', async () => {
    const prisma = makeAnnouncementPrisma();
    await expect(
      new AnnouncementVersionsService(prisma as never).publish(
        publishDto({ expires_at: '2026-11-13T07:00:00.000Z' }),
        actor,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ANNOUNCEMENT_SCHEDULE_INVALID });
  });

  it('corrects, withdraws and republishes as new versions; never edits in place', async () => {
    const prisma = makeAnnouncementPrisma();
    const service = new AnnouncementVersionsService(prisma as never);
    await service.publish(publishDto(), actor);
    const correction = await service.correct(
      ANN,
      {
        content: 'Sports day moved to Saturday.',
        base_version: 1,
        intent_id: '00000000-0000-4000-8000-000000000d02',
      } as never,
      actor,
    );
    expect(correction).toMatchObject({
      version: 2,
      kind: 'CORRECTION',
      audience_ref: 'parents',
    });
    const withdrawn = await service.withdraw(
      ANN,
      {
        base_version: 2,
        intent_id: '00000000-0000-4000-8000-000000000d03',
      } as never,
      actor,
    );
    expect(withdrawn).toMatchObject({ version: 3, kind: 'WITHDRAWAL' });
    expect(prisma.announcements.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ is_published: false }),
      }),
    );
    const republished = await service.republish(
      ANN,
      {
        base_version: 3,
        intent_id: '00000000-0000-4000-8000-000000000d04',
      } as never,
      actor,
    );
    expect(republished).toMatchObject({ version: 4, kind: 'REPUBLISH' });
    expect(prisma.versions.map((v) => v.version_no)).toEqual([1, 2, 3, 4]);
    expect(prisma.versions[0].content).toBe('Sports day is on Friday.');
  });

  it('a stale base is rejected and nothing is written', async () => {
    const prisma = makeAnnouncementPrisma();
    const service = new AnnouncementVersionsService(prisma as never);
    await service.publish(publishDto(), actor);
    await expect(
      service.correct(
        ANN,
        {
          content: 'x',
          base_version: 5,
          intent_id: '00000000-0000-4000-8000-000000000d05',
        } as never,
        actor,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.ANNOUNCEMENT_VERSION_STALE_BASE,
    });
    expect(prisma.versions).toHaveLength(1);
  });

  it('a withdrawn announcement cannot be corrected or withdrawn again', async () => {
    const prisma = makeAnnouncementPrisma();
    const service = new AnnouncementVersionsService(prisma as never);
    await service.publish(publishDto(), actor);
    await service.withdraw(
      ANN,
      {
        base_version: 1,
        intent_id: '00000000-0000-4000-8000-000000000d06',
      } as never,
      actor,
    );
    await expect(
      service.correct(
        ANN,
        {
          content: 'x',
          base_version: 2,
          intent_id: '00000000-0000-4000-8000-000000000d07',
        } as never,
        actor,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ANNOUNCEMENT_STATE_CONFLICT });
    await expect(
      service.withdraw(
        ANN,
        {
          base_version: 2,
          intent_id: '00000000-0000-4000-8000-000000000d08',
        } as never,
        actor,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ANNOUNCEMENT_STATE_CONFLICT });
  });

  it('republishing a live announcement is a state conflict', async () => {
    const prisma = makeAnnouncementPrisma();
    const service = new AnnouncementVersionsService(prisma as never);
    await service.publish(publishDto(), actor);
    await expect(
      service.republish(
        ANN,
        {
          base_version: 1,
          intent_id: '00000000-0000-4000-8000-000000000d09',
        } as never,
        actor,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ANNOUNCEMENT_STATE_CONFLICT });
  });
});
