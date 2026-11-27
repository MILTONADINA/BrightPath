import { createHash } from 'crypto';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { TvetPlacementLogSyncEntryDto } from './dto/logbook-sync.dto';
import { AttachmentOwnershipContext } from './tvet-attachments.helpers';
import {
  PlacementOfflineBounds,
  PlacementOfflineBoundsSource,
  UndecidedPlacementOfflineBoundsSource,
} from './tvet-logbook-sync-bounds';
import { TvetLogbookSyncService } from './tvet-logbook-sync.service';
import {
  DenyAllPlacementGrantSource,
  PlacementGrantSource,
} from './tvet-placement-capability.guard';

/**
 * FR-014 (feature-92, BP-BLUEPRINT-0623-001): authorized learners create
 * bounded entries with stable identity, device/sequence provenance and
 * attachment quarantine; server time and content digest are evidence
 * components and a timestamp alone is not verification.
 */
const TENANT = 'tenant-a';
const ORG = 'org-1';
const PLACEMENT = '11111111-1111-4111-8111-111111111111';
const LEARNER = 'learner-profile-1';
const CLIENT_ID = '22222222-2222-4222-8222-222222222222';

const ctx = (
  over: Partial<AttachmentOwnershipContext> = {},
): AttachmentOwnershipContext => ({
  userId: LEARNER,
  userRoles: ['student'],
  tenantId: TENANT,
  organizationScope: { tenantWide: false, organizationIds: [ORG] },
  ...over,
});

const input = (
  over: Partial<TvetPlacementLogSyncEntryDto> = {},
): TvetPlacementLogSyncEntryDto => ({
  client_entry_id: CLIENT_ID,
  device_id: 'device-7f3a',
  device_seq: 5,
  intent_id: 'intent-log-sync-01',
  origin: 'online',
  client_authored_at: '2026-11-10T08:00:00.000Z',
  entry_date: '2026-11-10',
  activities_description: 'Rewired a control panel',
  skills_learned: 'Panel wiring',
  hours_worked: 6,
  week_number: 2,
  ...over,
});

function expectedDigest(i: TvetPlacementLogSyncEntryDto): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        i.entry_date,
        i.week_number ?? null,
        i.hours_worked ?? null,
        i.activities_description,
        i.skills_learned ?? null,
        null,
        null,
      ]),
    )
    .digest('hex');
}

function storedRecord(over: Record<string, unknown> = {}) {
  return {
    id: 'sync-1',
    client_entry_id: CLIENT_ID,
    device_id: 'device-7f3a',
    device_seq: BigInt(5),
    origin: 'online',
    content_digest: expectedDigest(input()),
    server_received_at: new Date('2026-11-10T09:00:00.000Z'),
    client_authored_at: new Date('2026-11-10T08:00:00.000Z'),
    logbook_id: 'log-1',
    entry_version: 1,
    intent_id: 'intent-log-sync-01',
    ...over,
  };
}

function buildPrisma() {
  const tx = {
    attachment_logbooks: {
      create: jest.fn().mockResolvedValue({ id: 'log-1', entry_version: 1 }),
    },
    placement_log_sync_records: {
      create: jest.fn().mockImplementation(({ data }) =>
        Promise.resolve({
          id: 'sync-1',
          server_received_at: new Date('2026-11-10T09:00:00.000Z'),
          ...data,
        }),
      ),
    },
  };
  const prisma = {
    industry_attachments: {
      findFirst: jest.fn().mockResolvedValue({
        id: PLACEMENT,
        status: 'ongoing',
        student_id: 'stu-1',
        students: { organization_id: ORG },
      }),
    },
    students: { findFirst: jest.fn().mockResolvedValue({ id: 'stu-1' }) },
    attachment_logbooks: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ entry_version: 1, superseding_entries: [] }),
    },
    placement_log_sync_records: {
      findFirst: jest.fn().mockResolvedValue(null),
      count: jest.fn().mockResolvedValue(0),
      groupBy: jest.fn().mockResolvedValue([]),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return { prisma, tx };
}

function service(
  prisma: unknown,
  grants: PlacementGrantSource = new DenyAllPlacementGrantSource(),
  bounds: PlacementOfflineBoundsSource = new UndecidedPlacementOfflineBoundsSource(),
) {
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const svc = new TvetLogbookSyncService(
    prisma as PrismaService,
    audit as unknown as AuditService,
    grants,
    bounds,
  );
  return { svc, audit };
}

const codeOf = (err: unknown) =>
  (err as { getResponse: () => { code?: string } }).getResponse().code;

describe('FR-014 learner log-entry sync', () => {
  it('creates one claimed, unverified entry with a server digest, server time and audit in one transaction', async () => {
    const { prisma, tx } = buildPrisma();
    const { svc, audit } = service(prisma);
    const res = await svc.sync(PLACEMENT, ctx(), input());

    expect(res.outcome).toBe('created');
    expect(res.claim_status).toBe('claimed');
    expect(res.verification).toBe('unverified_claim');
    expect(res.sync.content_digest).toBe(expectedDigest(input()));
    expect(res.sync.server_received_at).toBe('2026-11-10T09:00:00.000Z');
    expect(tx.attachment_logbooks.create).toHaveBeenCalledTimes(1);
    const record = tx.placement_log_sync_records.create.mock.calls[0][0].data;
    expect(record).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      placement_id: PLACEMENT,
      author_id: LEARNER,
      client_entry_id: CLIENT_ID,
      device_id: 'device-7f3a',
      device_seq: BigInt(5),
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'placement_log_sync_record' }),
      { tx },
    );
  });

  it('predicates tenant and leaf school on the placement read', async () => {
    const { prisma } = buildPrisma();
    await service(prisma).svc.sync(PLACEMENT, ctx(), input());
    const where = prisma.industry_attachments.findFirst.mock.calls[0][0].where;
    expect(where.tenant_id).toBe(TENANT);
    expect(where.students).toEqual({ organization_id: { in: [ORG] } });
  });

  it('fails closed without a school scope and answers not-found outside it', async () => {
    const { prisma } = buildPrisma();
    const { svc } = service(prisma);
    await expect(
      svc.sync(PLACEMENT, ctx({ organizationScope: undefined }), input()),
    ).rejects.toBeInstanceOf(ForbiddenException);
    prisma.industry_attachments.findFirst.mockResolvedValueOnce(null);
    await expect(svc.sync(PLACEMENT, ctx(), input())).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('refuses a staff caller: only the learner authors their entries', async () => {
    const { prisma } = buildPrisma();
    await expect(
      service(prisma).svc.sync(
        PLACEMENT,
        ctx({ userRoles: ['teacher'] }),
        input(),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('returns the stored version for a duplicate submit and writes nothing', async () => {
    const { prisma, tx } = buildPrisma();
    prisma.placement_log_sync_records.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(storedRecord());
    const res = await service(prisma).svc.sync(
      PLACEMENT,
      ctx(),
      input({ intent_id: 'intent-retry' }),
    );
    expect(res.outcome).toBe('duplicate');
    expect(res.sync.logbook_id).toBe('log-1');
    expect(tx.attachment_logbooks.create).not.toHaveBeenCalled();
  });

  it('refuses attachment intake while OWNER-FILE-001 disables files', async () => {
    const { prisma, tx } = buildPrisma();
    const err = await service(prisma)
      .svc.sync(PLACEMENT, ctx(), input({ attachment_refs: ['photo-1'] }))
      .catch((e: unknown) => e);
    expect(codeOf(err)).toBe('PLACEMENT.ATTACHMENT.INTAKE_DISABLED');
    expect(tx.attachment_logbooks.create).not.toHaveBeenCalled();
  });

  it('keeps offline-origin acceptance disabled: ungranted capability, then undecided bounds', async () => {
    const { prisma, tx } = buildPrisma();
    const denied = await service(prisma)
      .svc.sync(PLACEMENT, ctx(), input({ origin: 'offline' }))
      .catch((e: unknown) => e);
    expect(codeOf(denied)).toBe('PLACEMENT.CAPABILITY.UNGRANTED');

    const grantAll = {
      granted: () => Promise.resolve(['placement.log.offline_accept']),
    } as unknown as PlacementGrantSource;
    const undecided = await service(prisma, grantAll)
      .svc.sync(PLACEMENT, ctx(), input({ origin: 'offline' }))
      .catch((e: unknown) => e);
    expect(codeOf(undecided)).toBe('PLACEMENT.OFFLINE.BOUNDS_UNDECIDED');
    expect(tx.attachment_logbooks.create).not.toHaveBeenCalled();
  });

  it('enforces supplied bounds only and refuses an entry beyond them without saving', async () => {
    const { prisma, tx } = buildPrisma();
    const grantAll = {
      granted: () => Promise.resolve(['placement.log.offline_accept']),
    } as unknown as PlacementGrantSource;
    const supplied: PlacementOfflineBounds = {
      maxEntriesPerDevice: 1,
      maxEntryAgeSeconds: Number.MAX_SAFE_INTEGER,
      maxContentBytes: Number.MAX_SAFE_INTEGER,
    };
    const bounds = {
      bounds: () => Promise.resolve(supplied),
    } as unknown as PlacementOfflineBoundsSource;
    prisma.placement_log_sync_records.count.mockResolvedValueOnce(1);
    const err = await service(prisma, grantAll, bounds)
      .svc.sync(PLACEMENT, ctx(), input({ origin: 'offline' }))
      .catch((e: unknown) => e);
    expect(codeOf(err)).toBe('PLACEMENT.OFFLINE.BOUND_EXCEEDED');
    expect(tx.attachment_logbooks.create).not.toHaveBeenCalled();
  });

  describe('BP-BLUEPRINT-0623-001 FR-014 row proof', () => {
    it('BP-BLUEPRINT-0623-001 FR-014 learner entries are bounded, carry device/sequence provenance, quarantine attachments and treat server time plus digest as evidence, not verification', async () => {
      // Stable identity + provenance + server evidence, still an unverified claim.
      const { prisma, tx } = buildPrisma();
      const { svc } = service(prisma);
      const res = await svc.sync(PLACEMENT, ctx(), input());
      expect(res).toMatchObject({
        outcome: 'created',
        claim_status: 'claimed',
        verification: 'unverified_claim',
      });
      expect(res.sync).toMatchObject({
        content_digest: expectedDigest(input()),
        server_received_at: '2026-11-10T09:00:00.000Z',
      });
      expect(
        tx.placement_log_sync_records.create.mock.calls[0][0].data,
      ).toMatchObject({
        tenant_id: TENANT,
        organization_id: ORG,
        client_entry_id: CLIENT_ID,
        device_id: 'device-7f3a',
        device_seq: BigInt(5),
        author_id: LEARNER,
      });

      // Only the learner authors; staff are refused and nothing is written.
      const staff = buildPrisma();
      await expect(
        service(staff.prisma).svc.sync(
          PLACEMENT,
          ctx({ userRoles: ['teacher'] }),
          input(),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(staff.tx.attachment_logbooks.create).not.toHaveBeenCalled();

      // Attachments are quarantined: intake is refused, never silently accepted.
      const att = buildPrisma();
      const attErr = await service(att.prisma)
        .svc.sync(PLACEMENT, ctx(), input({ attachment_refs: ['photo-1'] }))
        .catch((e: unknown) => e);
      expect(codeOf(attErr)).toBe('PLACEMENT.ATTACHMENT.INTAKE_DISABLED');
      expect(att.tx.attachment_logbooks.create).not.toHaveBeenCalled();

      // Bounded: an offline entry beyond supplied bounds is refused unsaved.
      const bd = buildPrisma();
      bd.prisma.placement_log_sync_records.count.mockResolvedValueOnce(1);
      const grantAll = {
        granted: () => Promise.resolve(['placement.log.offline_accept']),
      } as unknown as PlacementGrantSource;
      const bounds = {
        bounds: () =>
          Promise.resolve({
            maxEntriesPerDevice: 1,
            maxEntryAgeSeconds: Number.MAX_SAFE_INTEGER,
            maxContentBytes: Number.MAX_SAFE_INTEGER,
          }),
      } as unknown as PlacementOfflineBoundsSource;
      const bErr = await service(bd.prisma, grantAll, bounds)
        .svc.sync(PLACEMENT, ctx(), input({ origin: 'offline' }))
        .catch((e: unknown) => e);
      expect(codeOf(bErr)).toBe('PLACEMENT.OFFLINE.BOUND_EXCEEDED');
      expect(bd.tx.attachment_logbooks.create).not.toHaveBeenCalled();
    });
  });
});
