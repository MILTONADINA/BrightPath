import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { SecurityRoundsService } from './security-rounds.service';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';

jest.mock('../common/tenant-timezone.util', () => {
  const actual = jest.requireActual('../common/tenant-timezone.util');
  return { ...actual, resolveTenantTimezone: jest.fn() };
});

const mockResolveTz = resolveTenantTimezone as jest.Mock;

const TENANT = 'tenant-1';
const USER = 'user-1';
const TENANT_WIDE = { tenantWide: true, organizationIds: [] };

describe('SecurityRoundsService', () => {
  let service: SecurityRoundsService;
  let prisma: {
    $queryRaw: jest.Mock;
    profiles: { findUnique: jest.Mock; findFirst: jest.Mock };
    security_rounds: {
      findFirst: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      count: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
        findFirst: jest.fn(),
      },
      security_rounds: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue({ id: 'r1' }),
        update: jest.fn().mockResolvedValue({ id: 'r1' }),
        count: jest.fn().mockResolvedValue(0),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SecurityRoundsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(SecurityRoundsService);
    mockResolveTz.mockResolvedValue('UTC');
  });

  afterEach(() => jest.clearAllMocks());

  const dto = () => ({
    id: '10000000-0000-4000-8000-000000000001',
    checkpoint: 'Main Gate',
  });

  describe('create', () => {
    it('derives tenant + officer_id from the caller and creates', async () => {
      await service.create(dto(), USER, undefined, TENANT_WIDE);
      const data = prisma.security_rounds.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        tenant_id: TENANT,
        officer_id: USER,
        checkpoint: 'Main Gate',
        status: 'clear',
      });
    });

    it('rejects when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(
        service.create(dto(), USER, undefined, TENANT_WIDE),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('accepts the officer school and rejects an unrelated school scope', async () => {
      prisma.profiles.findFirst.mockResolvedValue({
        organization_id: 'school-A',
      });
      await expect(
        service.create(dto(), USER, ['security'], {
          tenantWide: false,
          organizationIds: ['school-A'],
        }),
      ).resolves.toEqual({ id: 'r1' });

      prisma.security_rounds.findFirst.mockResolvedValue(null);
      await expect(
        service.create(dto(), USER, ['security'], {
          tenantWide: false,
          organizationIds: ['school-B'],
        }),
      ).rejects.toThrow('not scoped to that campus');
    });

    it('keeps a newer correction intact when a create-shaped UUID replays', async () => {
      const corrected = {
        id: 'fixed-id',
        officer_id: USER,
        checkpoint: 'CORRECTED-CHECKPOINT-W012',
        status: 'issue',
        notes: 'CORRECTED-NOTES-W012',
        updated_at: new Date('2026-08-17T07:30:00.000Z'),
      };
      prisma.security_rounds.findFirst.mockResolvedValue(corrected);

      await expect(
        service.create(
          {
            ...dto(),
            id: 'fixed-id',
            checkpoint: 'STALE-CHECKPOINT-W012',
            status: 'clear',
            notes: 'STALE-NOTES-W012',
          },
          USER,
          ['security'],
          TENANT_WIDE,
        ),
      ).resolves.toBe(corrected);

      expect(prisma.security_rounds.update).not.toHaveBeenCalled();
      expect(prisma.security_rounds.create).not.toHaveBeenCalled();
    });

    // ── R78 per-record ownership (mirrors sync-security-round.runner.ts) ────
    describe('per-record ownership on idempotent replay', () => {
      const OTHER = 'officer-b';

      const foreignRound = () => ({ id: 'b-round', officer_id: OTHER });

      it("rejects a plain officer overwriting another officer's round", async () => {
        prisma.security_rounds.findFirst.mockResolvedValue(foreignRound());
        await expect(
          service.create(
            { checkpoint: 'Rear Gate', id: 'b-round' },
            USER,
            ['security'],
            TENANT_WIDE,
          ),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expect(prisma.security_rounds.update).not.toHaveBeenCalled();
        expect(prisma.security_rounds.create).not.toHaveBeenCalled();
      });

      it('rejects when the caller has no roles forwarded', async () => {
        prisma.security_rounds.findFirst.mockResolvedValue(foreignRound());
        await expect(
          service.create(
            { checkpoint: 'Rear Gate', id: 'b-round' },
            USER,
            undefined,
            TENANT_WIDE,
          ),
        ).rejects.toBeInstanceOf(ForbiddenException);
        expect(prisma.security_rounds.update).not.toHaveBeenCalled();
      });

      it('fails closed on an unattributed (null officer_id) round', async () => {
        prisma.security_rounds.findFirst.mockResolvedValue({
          id: 'legacy',
          officer_id: null,
        });
        await expect(
          service.create(
            { checkpoint: 'Rear Gate', id: 'legacy' },
            USER,
            ['security'],
            TENANT_WIDE,
          ),
        ).rejects.toBeInstanceOf(ForbiddenException);
      });

      it.each(['admin', 'principal'])(
        'allows %s to replay another officer round without mutating it',
        async (role) => {
          const existing = foreignRound();
          prisma.security_rounds.findFirst.mockResolvedValue(existing);
          await expect(
            service.create(
              { checkpoint: 'STALE-CHECKPOINT-W012', id: 'b-round' },
              USER,
              [role],
              TENANT_WIDE,
            ),
          ).resolves.toBe(existing);
          expect(prisma.security_rounds.update).not.toHaveBeenCalled();
          expect(prisma.security_rounds.create).not.toHaveBeenCalled();
        },
      );

      it('loads the existing row so the no-op returns authoritative fields', async () => {
        prisma.security_rounds.findFirst.mockResolvedValue(null);
        await service.create(
          { ...dto(), id: 'fixed-id' },
          USER,
          ['security'],
          TENANT_WIDE,
        );
        expect(prisma.security_rounds.findFirst).toHaveBeenCalledWith({
          where: { id: 'fixed-id', tenant_id: TENANT },
        });
      });
    });

    it('idempotent replay: creates with the supplied id when new', async () => {
      prisma.security_rounds.findFirst.mockResolvedValue(null);
      await service.create(
        { ...dto(), id: 'fixed-id' },
        USER,
        undefined,
        TENANT_WIDE,
      );
      const data = prisma.security_rounds.create.mock.calls[0][0].data;
      expect(data.id).toBe('fixed-id');
      expect(data.tenant_id).toBe(TENANT);
    });

    it('returns the tenant-owned winner when concurrent creates collide', async () => {
      const winner = {
        id: dto().id,
        tenant_id: TENANT,
        officer_id: USER,
        checkpoint: 'Main Gate',
      };
      prisma.security_rounds.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(winner);
      prisma.security_rounds.create.mockRejectedValue({ code: 'P2002' });

      await expect(
        service.create(dto(), USER, undefined, TENANT_WIDE),
      ).resolves.toBe(winner);
      expect(prisma.security_rounds.findFirst).toHaveBeenLastCalledWith({
        where: {
          id: dto().id,
          tenant_id: TENANT,
          officer_id: USER,
        },
      });
    });

    it('does not resolve a UUID collision to another tenant or officer', async () => {
      prisma.security_rounds.findFirst.mockResolvedValue(null);
      prisma.security_rounds.create.mockRejectedValue({ code: 'P2002' });

      await expect(
        service.create(dto(), USER, undefined, TENANT_WIDE),
      ).rejects.toMatchObject({
        code: 'P2002',
      });
    });

    it('threads optional status + notes through', async () => {
      await service.create(
        { ...dto(), status: 'issue', notes: 'broken lock' },
        USER,
        undefined,
        TENANT_WIDE,
      );
      const data = prisma.security_rounds.create.mock.calls[0][0].data;
      expect(data.status).toBe('issue');
      expect(data.notes).toBe('broken lock');
    });
  });

  describe('list', () => {
    it('scopes to the tenant and paginates', async () => {
      prisma.$queryRaw
        .mockResolvedValueOnce([{ id: 'r1' }])
        .mockResolvedValueOnce([{ total: 1n }]);
      const res = await service.list(USER, { page: 2, limit: 10 }, TENANT_WIDE);
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(2);
      expect(res.meta).toEqual({ total: 1, page: 2, limit: 10 });
    });

    it('applies default pagination', async () => {
      await service.list(USER, {}, TENANT_WIDE);
      const query = prisma.$queryRaw.mock.calls[0][0];
      expect(query.strings.join('?')).toContain('OFFSET ? LIMIT ?');
      expect(query.values).toEqual(expect.arrayContaining([0, 25]));
    });

    it('joins officer organization and filters a school-scoped list', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      await service.list(
        USER,
        {},
        {
          tenantWide: false,
          organizationIds: ['school-A'],
        },
      );
      const sql = prisma.$queryRaw.mock.calls[0][0];
      expect(sql.strings.join('?')).toContain('officer.organization_id IN');
      expect(sql.values).toContain('school-A');
    });
  });

  describe('today', () => {
    it('bounds the tenant day at server now so future patrols stay hidden', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-08-17T09:00:00Z'));
      prisma.$queryRaw
        .mockResolvedValueOnce([{ id: 'REAL-TODAY-ROUND-W012' }])
        .mockResolvedValueOnce([{ total: 1n }]);
      const res = await service.today(USER, TENANT_WIDE);
      const arg = prisma.$queryRaw.mock.calls[0][0];
      expect(arg.values).toEqual(
        expect.arrayContaining([
          TENANT,
          expect.any(Date),
          new Date('2026-08-17T09:00:00.000Z'),
        ]),
      );
      expect(res.data).toEqual([{ id: 'REAL-TODAY-ROUND-W012' }]);
      expect(res.meta.total).toBe(1);
      jest.useRealTimers();
    });

    it('returns a non-empty 200-row preview plus the authoritative 201 total', async () => {
      const preview = Array.from({ length: 200 }, (_, index) => ({
        id: `TODAY-ROUND-W012-${index + 1}`,
      }));
      prisma.$queryRaw
        .mockResolvedValueOnce(preview)
        .mockResolvedValueOnce([{ total: 201n }]);

      const res = await service.today(USER, TENANT_WIDE);

      expect(res.data).toHaveLength(200);
      expect(res.data[0].id).toBe('TODAY-ROUND-W012-1');
      expect(res.meta).toEqual({ total: 201, limit: 200, hasMore: true });
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(2);
    });

    // R75: a non-UTC tenant's "today" boundary must be the tenant-LOCAL
    // midnight expressed as a UTC instant, not server-UTC midnight. For an
    // EAT (UTC+3) tenant local midnight is 21:00 UTC the previous day.
    it('uses the tenant-local day start for a non-UTC tenant', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-06-15T01:00:00Z'));
      mockResolveTz.mockResolvedValue('Africa/Nairobi'); // UTC+3
      prisma.$queryRaw.mockResolvedValue([]);
      await service.today(USER, TENANT_WIDE);
      const arg = prisma.$queryRaw.mock.calls[0][0];
      // 2026-06-15 00:00 EAT === 2026-06-14T21:00:00Z
      expect(arg.values).toEqual(
        expect.arrayContaining([
          new Date('2026-06-14T21:00:00.000Z'),
          new Date('2026-06-15T01:00:00.000Z'),
        ]),
      );
      expect(mockResolveTz).toHaveBeenCalledWith(prisma, TENANT);
      jest.useRealTimers();
    });
  });
});

// Feature 81 (BPB-SECURITY-OPERATIONS-INCIDENTS) D3 domain anchors for the
// assurance policy consumed by the release guard (a build-time gate, not a
// route): an empty/suppressed scan and an unowned critical exception block.
import {
  evaluateReleaseSecurity as f81Release,
  evaluateScanResult as f81Scan,
} from '../common/graph-security-operations-incidents-policy-helper';

describe('BPB-SECURITY-OPERATIONS-INCIDENTS domain', () => {
  const allow = { id: 'dast-staging', origins: ['https://staging.example.test'] };
  const base = { scanner: 'zap', target: 'https://staging.example.test', exitStatus: 0 as number | null, exitSuppressed: false, reportExists: true, reportBytes: 100, parsedFindingCount: 0 as number | null, scannedTargets: ['https://staging.example.test'], reportDigest: 'sha256:r', artifactDigest: 'sha256:a' };

  it('BP-BLUEPRINT-0438-AC-001 Scanner against an empty target or with a suppressed exit stays failed', () => {
    expect(f81Scan(base, allow).verdict).toBe('PASSED');
    for (const patch of [{ target: '' }, { target: undefined }, { exitSuppressed: true }, { exitStatus: null }, { reportBytes: 0 }, { parsedFindingCount: null }, { target: 'https://prod.example.test' }]) {
      expect(f81Scan({ ...base, ...patch }, allow).verdict).toBe('FAILED');
    }
  });

  it('BP-BLUEPRINT-0440-AC-001 Critical threat exception without owner or recovery proof blocks the exact artifact', () => {
    const exception = { exceptionId: 'ex-1', decisionId: 'T-1', artifactDigest: 'sha256:a', profileId: 'P', ownerRef: 'owner', ownerActive: true, expiresAt: null, recoveryProofRef: 'proof' };
    const input = {
      artifactDigest: 'sha256:a', profileId: 'P',
      decisions: [{ decisionId: 'T-1', severity: 'CRITICAL' as const, kind: 'THREAT' as const, resolution: 'EXCEPTED' as const }],
      exceptions: [exception],
      controls: [{ controlId: 'C', mutationProofRef: 'm' }],
      signals: [{ signalId: 'S', available: true }],
      recoveryPaths: [{ pathId: 'R', ownerRef: 'owner', available: true }],
      scans: [f81Scan(base, allow)],
      required: { controlIds: ['C'], signalIds: ['S'], recoveryPathIds: ['R'], scanners: ['zap'] },
      now: new Date('2026-11-10T12:00:00Z'),
    };
    expect(f81Release(input).verdict).toBe('ELIGIBLE');
    expect(f81Release({ ...input, exceptions: [{ ...exception, ownerRef: null }] }).reasons).toEqual([{ code: 'exception_unowned', ref: 'ex-1' }]);
    expect(f81Release({ ...input, exceptions: [{ ...exception, recoveryProofRef: null }] }).reasons).toEqual([{ code: 'exception_recovery_proof_missing', ref: 'ex-1' }]);
  });
});
