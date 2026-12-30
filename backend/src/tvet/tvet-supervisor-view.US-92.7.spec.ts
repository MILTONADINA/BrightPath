import { NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { AttachmentOwnershipContext } from './tvet-attachments.helpers';
import { UndecidedPlacementOfflineBoundsSource } from './tvet-logbook-sync-bounds';
import { TvetLogbookSyncService } from './tvet-logbook-sync.service';
import { DenyAllPlacementGrantSource } from './tvet-placement-capability.guard';
import { countEntryAttestations } from './tvet-supervisor-view-count.helper';
import { TvetSupervisorViewService } from './tvet-supervisor-view.service';

/**
 * US-92.7 (feature-92, BP-BLUEPRINT-0623-AC-001): after a supervisor change
 * only attestations by the supervisor authorized at signing time on the exact
 * entry version count; duplicate or out-of-order sync returns the same
 * version or an explicit conflict; nothing unsaved is shown as saved.
 */
const TENANT = 'tenant-a';
const ORG = 'org-1';
const PLACEMENT = '11111111-1111-4111-8111-111111111111';
const OLD_SUP = 'sup-old';
const NEW_SUP = 'sup-new';
const CHANGE_AT = new Date('2026-11-05T00:00:00.000Z');

const assignments = [
  {
    id: 'asg-new',
    kind: 'staff',
    staff_user_id: NEW_SUP,
    valid_from: CHANGE_AT,
    valid_to: null,
  },
  {
    id: 'asg-old',
    kind: 'staff',
    staff_user_id: OLD_SUP,
    valid_from: new Date('2026-10-01T00:00:00.000Z'),
    valid_to: CHANGE_AT,
  },
];

const att = (over: Record<string, unknown>) => ({
  logbook_id: 'log-1',
  entry_version: 2,
  signer_id: NEW_SUP,
  kind: 'supervisor',
  server_received_at: new Date('2026-11-06T00:00:00.000Z'),
  signer_authority_snapshot: { assignment_id: 'asg-new' },
  ...over,
});

const ctx = (
  userId: string,
  roles = ['teacher'],
): AttachmentOwnershipContext => ({
  userId,
  userRoles: roles,
  tenantId: TENANT,
  organizationScope: { tenantWide: false, organizationIds: [ORG] },
});

const codeOf = (err: unknown) =>
  (err as { getResponse: () => { code?: string } }).getResponse().code;

describe('US-92.7 exact-version authorized attestation count', () => {
  const entry = { id: 'log-1', entry_version: 2 };

  it('counts the new supervisor on the exact version and not the replaced supervisor signing after the change', () => {
    const counts = countEntryAttestations(
      entry,
      [
        att({}),
        att({
          signer_id: OLD_SUP,
          signer_authority_snapshot: { assignment_id: 'asg-old' },
          server_received_at: new Date('2026-11-07T00:00:00.000Z'),
        }),
      ],
      assignments,
    );
    expect(counts.counted_supervisor_attestations).toBe(1);
    expect(counts.uncounted_supervisor_attestations).toBe(1);
  });

  it('does not count an attestation on another entry version', () => {
    const counts = countEntryAttestations(
      entry,
      [att({ entry_version: 1 })],
      assignments,
    );
    expect(counts.counted_supervisor_attestations).toBe(0);
  });

  it('does not trust a snapshot naming another signer assignment', () => {
    const counts = countEntryAttestations(
      entry,
      [
        att({
          signer_id: OLD_SUP,
          signer_authority_snapshot: { assignment_id: 'asg-new' },
        }),
      ],
      assignments,
    );
    expect(counts.counted_supervisor_attestations).toBe(0);
    expect(counts.uncounted_supervisor_attestations).toBe(1);
  });

  it('a learner attestation is never a supervisor count', () => {
    const counts = countEntryAttestations(
      entry,
      [
        att({
          kind: 'learner',
          signer_id: 'learner-1',
          signer_authority_snapshot: {},
        }),
      ],
      assignments,
    );
    expect(counts.learner_attested).toBe(true);
    expect(counts.counted_supervisor_attestations).toBe(0);
  });
});

function viewPrisma() {
  return {
    industry_attachments: {
      findFirst: jest.fn().mockResolvedValue({
        id: PLACEMENT,
        status: 'ongoing',
        start_date: new Date('2026-10-01T00:00:00.000Z'),
        end_date: new Date('2027-01-31T00:00:00.000Z'),
        students: { organization_id: ORG },
      }),
    },
    placement_supervisor_assignments: {
      findMany: jest.fn().mockResolvedValue(assignments),
    },
    attachment_logbooks: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'log-1',
          entry_version: 2,
          entry_date: new Date('2026-11-04T00:00:00.000Z'),
          week_number: 5,
          hours_worked: 6,
          activities_description: 'Authored offline',
          skills_learned: null,
        },
      ]),
    },
    placement_log_attestations: {
      findMany: jest.fn().mockResolvedValue([
        att({}),
        att({
          signer_id: OLD_SUP,
          signer_authority_snapshot: { assignment_id: 'asg-old' },
          server_received_at: new Date('2026-11-07T00:00:00.000Z'),
        }),
      ]),
    },
    placement_log_evidence: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'ev-1',
          logbook_id: 'log-1',
          entry_version: 2,
          purpose: 'work_photo',
          scan_state: 'quarantined',
        },
      ]),
    },
  };
}

describe('US-92.7 purpose-scoped supervisor view', () => {
  it('returns only current versions, counts and evidence metadata for the current supervisor', async () => {
    const prisma = viewPrisma();
    const svc = new TvetSupervisorViewService(
      prisma as unknown as PrismaService,
    );
    const view = await svc.view(PLACEMENT, ctx(NEW_SUP), { limit: 100 });

    expect(view.placement.assignment_id).toBe('asg-new');
    expect(view.entries[0]).toMatchObject({
      counted_supervisor_attestations: 1,
      uncounted_supervisor_attestations: 1,
      verification: 'attested',
    });
    expect(view.entries[0].evidence[0]).toEqual({
      id: 'ev-1',
      entry_version: 2,
      purpose: 'work_photo',
      scan_state: 'quarantined',
    });
    expect(view.entries[0].evidence[0]).not.toHaveProperty('storage_path');
    const entryWhere = prisma.attachment_logbooks.findMany.mock.calls[0][0];
    expect(entryWhere.where.tenant_id).toBe(TENANT);
    expect(entryWhere.where.superseding_entries).toEqual({ none: {} });
    expect(entryWhere.take).toBeLessThanOrEqual(101);
    expect(
      prisma.placement_log_attestations.findMany.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: TENANT, organization_id: ORG });
  });

  it('refuses the replaced supervisor', async () => {
    const svc = new TvetSupervisorViewService(
      viewPrisma() as unknown as PrismaService,
    );
    const err = await svc
      .view(PLACEMENT, ctx(OLD_SUP), {})
      .catch((e: unknown) => e);
    expect(codeOf(err)).toBe('PLACEMENT.SUPERVISOR.NOT_CURRENT');
  });

  it('answers the generic not-found for another school', async () => {
    const prisma = viewPrisma();
    prisma.industry_attachments.findFirst.mockResolvedValueOnce(null);
    const svc = new TvetSupervisorViewService(
      prisma as unknown as PrismaService,
    );
    await expect(svc.view(PLACEMENT, ctx(NEW_SUP), {})).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

describe('US-92.7 duplicate, out-of-order and truthful loss state', () => {
  const syncPrisma = (
    stored: Record<string, unknown> | null,
    lastSeq: bigint | null,
  ) => ({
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
      findFirst: jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(stored)
        .mockResolvedValueOnce(
          lastSeq === null ? null : { device_seq: lastSeq },
        ),
      groupBy: jest.fn().mockResolvedValue([
        {
          device_id: 'device-lost',
          _max: {
            device_seq: BigInt(3),
            server_received_at: new Date('2026-11-04T00:00:00.000Z'),
          },
          _count: { _all: 3 },
        },
      ]),
    },
    $transaction: jest.fn(),
  });
  const svc = (prisma: unknown) =>
    new TvetLogbookSyncService(
      prisma as PrismaService,
      { logAwait: jest.fn() } as unknown as AuditService,
      new DenyAllPlacementGrantSource(),
      new UndecidedPlacementOfflineBoundsSource(),
    );
  const learner = ctx('learner-1', ['student']);
  const body = {
    client_entry_id: '22222222-2222-4222-8222-222222222222',
    device_id: 'device-lost',
    device_seq: 2,
    intent_id: 'intent-2',
    origin: 'online' as const,
    entry_date: '2026-11-04',
    activities_description: 'Phone edit',
  };

  it('a divergent resubmit of the same identity is an explicit conflict, never a second entry', async () => {
    const prisma = syncPrisma(
      { content_digest: 'f'.repeat(64), logbook_id: 'log-1', entry_version: 1 },
      null,
    );
    const err = await svc(prisma)
      .sync(PLACEMENT, learner, body)
      .catch((e: unknown) => e);
    expect(codeOf(err)).toBe('PLACEMENT.SYNC.DIVERGENT');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('an out-of-order device sequence is an explicit conflict', async () => {
    const prisma = syncPrisma(null, BigInt(3));
    const err = await svc(prisma)
      .sync(PLACEMENT, learner, body)
      .catch((e: unknown) => e);
    expect(codeOf(err)).toBe('PLACEMENT.SYNC.OUT_OF_ORDER');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('lists only server-acknowledged sequences per device so unsynced entries are never shown as saved', async () => {
    const prisma = syncPrisma(null, null);
    const page = await svc(prisma).deviceAcks(PLACEMENT, learner, {});
    expect(page.items).toEqual([
      {
        device_id: 'device-lost',
        last_acknowledged_seq: 3,
        acknowledged_entries: 3,
        last_server_received_at: '2026-11-04T00:00:00.000Z',
      },
    ]);
    const where =
      prisma.placement_log_sync_records.groupBy.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      placement_id: PLACEMENT,
      author_id: 'learner-1',
    });
  });
});
