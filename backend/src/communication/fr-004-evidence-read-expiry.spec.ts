/**
 * features/feature-09 FR-004 (BP-COMMS-EVIDENCE-PRESERVE-001 / -AC-001): held evidence
 * is readable only under the separate communication.evidence.read capability
 * (moderators and referrers without it are refused), and expiry is explicit: a
 * CronSecretGuard sweep appends an expiry record per past-due time-limited hold and
 * never deletes or updates a hold or snapshot.
 */
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { ErrorCode } from '../common/errors/error-codes';
import { COMMUNICATION_CAPABILITIES } from '../common/capabilities/communication.capabilities';
import { EvidenceHoldService } from './evidence-hold.service';
import { EvidenceHoldExpiryController } from './evidence-hold-expiry.controller';
import {
  EVIDENCE_READ_CAPABILITY,
  expireDueEvidenceHolds,
  isEvidenceHoldExpired,
} from './evidence-hold-rules.helper';
import {
  COMM_CAPABILITY_NOT_GRANTED,
  DenyAllCommCapabilityGrants,
  type CommCapabilityGrantSource,
  type CommCapabilityRequest,
} from './outbox/comm-capability-grants';
import { CRON_JOBS } from '../cli/cron-jobs';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const vercel = require('../../vercel.json') as {
  crons: Array<{ path: string }>;
};

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '22222222-2222-4222-8222-222222222222';
const HOLD = '33333333-3333-4333-8333-333333333333';
const NOW = new Date('2026-11-12T08:00:00Z');

class Grants implements CommCapabilityGrantSource {
  readonly asked: CommCapabilityRequest[] = [];
  constructor(private readonly allow: (c: string) => boolean) {}
  isGranted(request: CommCapabilityRequest): Promise<boolean> {
    this.asked.push(request);
    return Promise.resolve(this.allow(request.capability));
  }
}

function evidencePrisma(opts: {
  hold?: Record<string, unknown> | null;
  expiry?: Record<string, unknown> | null;
}) {
  const tx = {
    comm_evidence_holds: {
      findFirst: jest.fn().mockResolvedValue(
        opts.hold === undefined
          ? {
              id: HOLD,
              purpose: 'safeguarding',
              hold_kind: 'legal_hold',
              hold_until: null,
            }
          : opts.hold,
      ),
      update: jest.fn(),
      delete: jest.fn(),
    },
    comm_evidence_hold_expiries: {
      findFirst: jest.fn().mockResolvedValue(opts.expiry ?? null),
    },
    comm_evidence_snapshots: {
      findFirst: jest.fn().mockResolvedValue({
        hold_id: HOLD,
        conversation_id: '44444444-4444-4444-8444-444444444444',
        message_id: '55555555-5555-4555-8555-555555555555',
        sender_id: '66666666-6666-4666-8666-666666666666',
        content: 'original text before edit',
        content_digest: 'a'.repeat(64),
        captured_at: new Date('2026-11-10T00:00:00Z'),
      }),
      update: jest.fn(),
      delete: jest.fn(),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
  };
  return { prisma: prisma as unknown as PrismaService, tx };
}

describe('FR-004 separately authorized evidence read', () => {
  it('registers communication.evidence.read as its own capability', () => {
    expect(EVIDENCE_READ_CAPABILITY).toBe('communication.evidence.read');
    expect(COMMUNICATION_CAPABILITIES).toContain('communication.evidence.read');
  });

  it('refuses every read under the deny-all grant source before any row is read', async () => {
    const { prisma, tx } = evidencePrisma({});
    const service = new EvidenceHoldService(
      prisma,
      new DenyAllCommCapabilityGrants(),
    );
    await expect(service.readSnapshot(TENANT, ACTOR, HOLD)).rejects.toThrow(
      new ForbiddenException(COMM_CAPABILITY_NOT_GRANTED),
    );
    expect(tx.comm_evidence_holds.findFirst).not.toHaveBeenCalled();
    expect(tx.comm_evidence_snapshots.findFirst).not.toHaveBeenCalled();
  });

  it('refuses a moderator or referrer who holds moderation/report grants but not evidence.read', async () => {
    const { prisma, tx } = evidencePrisma({});
    const grants = new Grants(
      (c) =>
        c.startsWith('communication.moderation.') ||
        c === 'communication.report',
    );
    const service = new EvidenceHoldService(prisma, grants);
    await expect(service.readSnapshot(TENANT, ACTOR, HOLD)).rejects.toThrow(
      COMM_CAPABILITY_NOT_GRANTED,
    );
    expect(grants.asked.map((r) => r.capability)).toEqual([
      'communication.evidence.read',
    ]);
    expect(tx.comm_evidence_snapshots.findFirst).not.toHaveBeenCalled();
  });

  it('returns the held snapshot (not the live message) to an evidence.read holder and audits the read', async () => {
    const { prisma, tx } = evidencePrisma({});
    const service = new EvidenceHoldService(
      prisma,
      new Grants((c) => c === 'communication.evidence.read'),
    );
    const out = await service.readSnapshot(TENANT, ACTOR, HOLD);
    expect(out.content).toBe('original text before edit');
    expect(out.hold_id).toBe(HOLD);
    expect(tx.comm_evidence_holds.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: HOLD, tenant_id: TENANT } }),
    );
    expect(tx.comm_evidence_snapshots.findFirst).toHaveBeenCalledWith({
      where: { hold_id: HOLD, tenant_id: TENANT },
    });
    const audit = tx.audit_logs.create.mock.calls[0][0] as {
      data: { action: string; changes: Record<string, unknown> };
    };
    expect(audit.data.action).toBe('READ');
    expect(JSON.stringify(audit.data.changes)).not.toContain('original text');
  });

  it('a hold in another tenant is not found', async () => {
    const { prisma } = evidencePrisma({ hold: null });
    const service = new EvidenceHoldService(prisma, new Grants(() => true));
    await expect(
      service.readSnapshot(TENANT, ACTOR, HOLD),
    ).rejects.toMatchObject({ code: ErrorCode.COMM_EVIDENCE_HOLD_NOT_FOUND });
  });

  it('an expired time-limited hold is refused with COMM.EVIDENCE_HOLD.EXPIRED', async () => {
    const { prisma, tx } = evidencePrisma({
      hold: {
        id: HOLD,
        purpose: 'dispute',
        hold_kind: 'time_limited',
        hold_until: new Date('2020-01-01T00:00:00Z'),
      },
    });
    const service = new EvidenceHoldService(prisma, new Grants(() => true));
    await expect(
      service.readSnapshot(TENANT, ACTOR, HOLD),
    ).rejects.toMatchObject({ code: ErrorCode.COMM_EVIDENCE_HOLD_EXPIRED });
    expect(tx.comm_evidence_snapshots.findFirst).not.toHaveBeenCalled();
  });
});

describe('FR-004 explicit expiry treatment', () => {
  it('a legal hold never expires by time; a time-limited hold expires at hold_until', () => {
    expect(
      isEvidenceHoldExpired(
        { hold_kind: 'legal_hold', hold_until: null },
        false,
        NOW,
      ),
    ).toBe(false);
    expect(
      isEvidenceHoldExpired(
        {
          hold_kind: 'time_limited',
          hold_until: new Date('2026-11-12T08:00:00Z'),
        },
        false,
        NOW,
      ),
    ).toBe(true);
    expect(
      isEvidenceHoldExpired(
        {
          hold_kind: 'time_limited',
          hold_until: new Date('2026-12-01T00:00:00Z'),
        },
        false,
        NOW,
      ),
    ).toBe(false);
    expect(
      isEvidenceHoldExpired(
        { hold_kind: 'legal_hold', hold_until: null },
        true,
        NOW,
      ),
    ).toBe(true);
  });

  function sweepPrisma(
    due: Array<Record<string, unknown>>,
    conflictOn?: string,
  ) {
    const tx = {
      comm_evidence_hold_expiries: {
        create: jest.fn(({ data }: { data: { hold_id: string } }) => {
          if (data.hold_id === conflictOn) {
            return Promise.reject(
              Object.assign(new Error('dup'), { code: 'P2002' }),
            );
          }
          return Promise.resolve({ id: `exp-${data.hold_id}` });
        }),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
      comm_evidence_holds: { update: jest.fn(), delete: jest.fn() },
      comm_evidence_snapshots: { update: jest.fn(), delete: jest.fn() },
    };
    const prisma = {
      $queryRaw: jest.fn().mockResolvedValue(due),
      $transaction: jest.fn((fn: (client: typeof tx) => unknown) => fn(tx)),
    };
    return { prisma, tx };
  }

  it('appends one expiry record and audit row per due hold, deleting and updating nothing', async () => {
    const due = [
      {
        id: 'h1',
        tenant_id: TENANT,
        hold_until: new Date('2026-11-01T00:00:00Z'),
      },
      {
        id: 'h2',
        tenant_id: 'other-tenant',
        hold_until: new Date('2026-11-02T00:00:00Z'),
      },
    ];
    const { prisma, tx } = sweepPrisma(due);
    const result = await expireDueEvidenceHolds(prisma as never, NOW, 100);
    expect(result).toEqual({ expired: 2, already_expired: 0 });
    expect(tx.comm_evidence_hold_expiries.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'other-tenant',
          hold_id: 'h2',
          recorded_by: 'expiry_cron',
        }),
      }),
    );
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(2);
    expect(tx.comm_evidence_holds.update).not.toHaveBeenCalled();
    expect(tx.comm_evidence_holds.delete).not.toHaveBeenCalled();
    expect(tx.comm_evidence_snapshots.update).not.toHaveBeenCalled();
    expect(tx.comm_evidence_snapshots.delete).not.toHaveBeenCalled();
    const sql = JSON.stringify(prisma.$queryRaw.mock.calls[0][0]);
    expect(sql).toContain("hold_kind = 'time_limited'");
    expect(sql).toContain('NOT EXISTS');
    expect(sql).toContain('LIMIT');
  });

  it('counts a hold a concurrent run recorded first instead of failing', async () => {
    const { prisma } = sweepPrisma(
      [
        {
          id: 'h1',
          tenant_id: TENANT,
          hold_until: new Date('2026-11-01T00:00:00Z'),
        },
      ],
      'h1',
    );
    await expect(expireDueEvidenceHolds(prisma as never, NOW)).resolves.toEqual(
      {
        expired: 0,
        already_expired: 1,
      },
    );
  });

  it('the cron route is CronSecretGuard-protected and registered in cron-jobs and vercel.json', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      EvidenceHoldExpiryController,
    ) as unknown[];
    expect(guards).toContain(CronSecretGuard);
    const path = '/api/v1/internal/cron/comm-evidence-expiry';
    expect(CRON_JOBS.map((j) => j.vercelPath)).toContain(path);
    expect(vercel.crons.map((c) => c.path)).toContain(path);
  });
});
