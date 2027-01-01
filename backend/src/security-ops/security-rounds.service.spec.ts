import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { SecurityRoundsService } from './security-rounds.service';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { SecurityRoundObservationsService } from './security-round-observations.service';
import { SecurityVisitorEntriesService } from './security-visitor-entries.service';
import { SecurityIncidentEvidenceService } from './security-incident-evidence.service';
import { SecurityOperationsController } from './security-operations.controller';
import { SecurityIncidentRecordsController } from './security-incident-records.controller';
import { SecurityOpsController } from './security-ops.controller';
import { SecurityRoundObservationsController } from './security-round-observations.controller';
import { SecurityVisitorsController } from '../security/security-visitors.controller';
import { SecurityOperationsCapabilityGuard } from './security-operations-capability.guard';
import {
  containsCompletionClaim,
  securityOutagePresentation,
  SECURITY_OPS_COPY,
} from '../common/graph-security-operations-policy-helper';
import {
  actorOf as d3ActorOf,
  SCHOOL_A as D3_SCHOOL_A,
  SecurityOpsFakeDb,
  seedProfile,
  TENANT as D3_TENANT,
} from './security-ops-fake-db.spec-helper';

// The round's school is the officer's grant; proven over the real reader in
// security-facilities-b0101.http.spec.ts.
jest.mock('./security-round-school.helper', () => ({
  resolveRoundSchool: jest.fn().mockResolvedValue('school-1'),
}));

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
  const allow = {
    id: 'dast-staging',
    origins: ['https://staging.example.test'],
  };
  const base = {
    scanner: 'zap',
    target: 'https://staging.example.test',
    exitStatus: 0 as number | null,
    exitSuppressed: false,
    reportExists: true,
    reportBytes: 100,
    parsedFindingCount: 0 as number | null,
    scannedTargets: ['https://staging.example.test'],
    reportDigest: 'sha256:r',
    artifactDigest: 'sha256:a',
  };

  it('BP-BLUEPRINT-0438-AC-001 Scanner against an empty target or with a suppressed exit stays failed', () => {
    expect(f81Scan(base, allow).verdict).toBe('PASSED');
    for (const patch of [
      { target: '' },
      { target: undefined },
      { exitSuppressed: true },
      { exitStatus: null },
      { reportBytes: 0 },
      { parsedFindingCount: null },
      { target: 'https://prod.example.test' },
    ]) {
      expect(f81Scan({ ...base, ...patch }, allow).verdict).toBe('FAILED');
    }
  });

  it('BP-BLUEPRINT-0440-AC-001 Critical threat exception without owner or recovery proof blocks the exact artifact', () => {
    const exception = {
      exceptionId: 'ex-1',
      decisionId: 'T-1',
      artifactDigest: 'sha256:a',
      profileId: 'P',
      ownerRef: 'owner',
      ownerActive: true,
      expiresAt: null,
      recoveryProofRef: 'proof',
    };
    const input = {
      artifactDigest: 'sha256:a',
      profileId: 'P',
      decisions: [
        {
          decisionId: 'T-1',
          severity: 'CRITICAL' as const,
          kind: 'THREAT' as const,
          resolution: 'EXCEPTED' as const,
        },
      ],
      exceptions: [exception],
      controls: [{ controlId: 'C', mutationProofRef: 'm' }],
      signals: [{ signalId: 'S', available: true }],
      recoveryPaths: [{ pathId: 'R', ownerRef: 'owner', available: true }],
      scans: [f81Scan(base, allow)],
      required: {
        controlIds: ['C'],
        signalIds: ['S'],
        recoveryPathIds: ['R'],
        scanners: ['zap'],
      },
      now: new Date('2026-11-10T12:00:00Z'),
    };
    expect(f81Release(input).verdict).toBe('ELIGIBLE');
    expect(
      f81Release({ ...input, exceptions: [{ ...exception, ownerRef: null }] })
        .reasons,
    ).toEqual([{ code: 'exception_unowned', ref: 'ex-1' }]);
    expect(
      f81Release({
        ...input,
        exceptions: [{ ...exception, recoveryProofRef: null }],
      }).reasons,
    ).toEqual([{ code: 'exception_recovery_proof_missing', ref: 'ex-1' }]);
  });
});

// ---------------------------------------------------------------------------
// Feature 33 anchors (Test Coverage Map, D3): truthful rounds and FR-007
// separation, over the shared in-memory Prisma stand-in.
// ---------------------------------------------------------------------------
describe('SecurityRoundObservationsService anchors (FR-007..FR-012, US-33.2, US-33.5)', () => {
  const OFFICER = '33333333-3333-4333-8333-333333333333';
  const OTHER_OFFICER = '66666666-6666-4666-8666-666666666666';
  const LEARNER_REF = 'learner-ref-0042';
  const ROUND = '77777777-7777-4777-8777-777777777777';
  const VARIANT = '78787878-7878-4787-8787-787878787878';
  const CONTROL = '79797979-7979-4797-8797-797979797979';
  const uuid = (n: number) =>
    `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const windowStart = new Date('2026-05-01T20:00:00Z');
  const windowEnd = new Date('2026-05-01T22:00:00Z');
  const inWindow = '2026-05-01T21:00:00.000Z';
  const onTime = new Date('2026-05-01T21:30:00Z');
  const nextDay = new Date('2026-05-02T08:00:00Z');
  const rule = {
    requireLocationFix: true,
    requireCaptureInWindow: true,
    allowLate: false,
  };

  function seedRound(
    db: SecurityOpsFakeDb,
    roundId: string,
    n: number,
    officer = OFFICER,
  ) {
    db.seed('security_round_assignments', {
      id: uuid(n),
      tenant_id: D3_TENANT,
      organization_id: D3_SCHOOL_A,
      round_id: roundId,
      officer_id: officer,
      window_start: windowStart,
      window_end: windowEnd,
      required_checkpoints: ['Gate A', 'Gate B', 'Gate C'],
      completion_rule: rule,
    });
  }

  const obs = (n: number, checkpoint: string, location_present = false) => ({
    id: uuid(n),
    checkpoint,
    captured_at: inWindow,
    location_present,
  });

  function contextFor(
    controller: { prototype: object },
    handler: string,
  ): ExecutionContext {
    return {
      getHandler: () =>
        (controller.prototype as Record<string, object>)[handler],
      getClass: () => controller,
      switchToHttp: () => ({
        getRequest: () => ({ user: { sub: OFFICER, tenant_id: D3_TENANT } }),
      }),
    } as unknown as ExecutionContext;
  }

  it('BPA-SECURITY-OPERATIONS D3 BP-SECURITY-OPERATION-PRIVACY-AC-001: round capability reads no visitor or incident data; outage shows manual procedure', async () => {
    // This file mocks the tenant time zone; the visitor register needs one.
    mockResolveTz.mockResolvedValue('UTC');
    const db = new SecurityOpsFakeDb();
    seedProfile(db, OFFICER);
    seedProfile(db, OTHER_OFFICER);
    seedRound(db, ROUND, 900);
    db.seed('security_entry_procedures', {
      tenant_id: D3_TENANT,
      organization_id: D3_SCHOOL_A,
      version: 1,
      required_fields: ['phone'],
      retention_class: 'visitor_entry_lb08',
      day_boundary_minutes: 0,
    });
    db.seed('security_retention_policies', {
      tenant_id: D3_TENANT,
      organization_id: D3_SCHOOL_A,
      record_kind: 'incident_evidence',
      retention_class: 'incident_lb08',
      period_days: 365,
      version: 1,
    });
    const prisma = db as unknown as PrismaService;
    const steward = d3ActorOf(OTHER_OFFICER);
    await new SecurityVisitorEntriesService(prisma).register(
      steward,
      {
        id: uuid(500),
        visitor_name: 'Ama',
        purpose: 'Meeting',
        phone: '0700000000',
      },
      windowStart,
    );
    await new SecurityIncidentEvidenceService(prisma).record(
      steward,
      {
        id: uuid(501),
        incident_type: 'theft',
        severity: 'low',
        title: 'Bag',
        description: 'Bag missing',
        location: 'Hall',
      },
      windowStart,
    );

    // The guard holds only the round capability: the round is recorded.
    const rounds = new SecurityRoundObservationsService(prisma);
    const recorded = await rounds.record(
      d3ActorOf(OFFICER),
      ROUND,
      obs(1, 'Gate A', true),
      onTime,
    );
    expect(recorded.outcome).toBe('recorded');

    // Every visitor or incident list/search/read route is denied, and the
    // refusal carries the capability name only - never an id or a count.
    const guard = new SecurityOperationsCapabilityGuard(new Reflector(), {
      grantedCapabilities: async () => ['security.round.record'],
    });
    const denied: Array<[{ prototype: object }, string]> = [
      [SecurityOperationsController, 'list'],
      [SecurityIncidentRecordsController, 'read'],
      [SecurityOpsController, 'listIncidents'],
      [SecurityVisitorsController, 'getVisitors'],
      [SecurityVisitorsController, 'getCurrentVisitors'],
    ];
    for (const [controller, handler] of denied) {
      const refusal = await guard
        .canActivate(contextFor(controller, handler))
        .catch((e: unknown) => e);
      expect(refusal).toMatchObject({ code: 'SECURITY.CAPABILITY.REQUIRED' });
      const body = JSON.stringify(
        (refusal as { getResponse(): unknown }).getResponse(),
      );
      expect(body).not.toContain(uuid(500));
      expect(body).not.toContain(uuid(501));
      expect(body).not.toContain('Ama');
    }
    await expect(
      guard.canActivate(
        contextFor(SecurityRoundObservationsController, 'record'),
      ),
    ).resolves.toBe(true);

    // The round read itself carries no visitor or incident data.
    const view = JSON.stringify(await rounds.get(d3ActorOf(OFFICER), ROUND));
    for (const secret of [
      'Ama',
      '0700000000',
      'Bag missing',
      uuid(500),
      uuid(501),
    ]) {
      expect(view).not.toContain(secret);
    }

    // Connectivity lost during an evacuation drill: manual procedure only.
    const outage = securityOutagePresentation({
      connectivity: false,
      backendReachable: false,
    });
    expect(outage).toEqual({
      mode: 'manual_procedure',
      text: SECURITY_OPS_COPY.manualProcedure,
      completionClaimsAllowed: false,
    });
    expect(containsCompletionClaim(outage.text!)).toBe(false);
    expect(
      securityOutagePresentation({ connectivity: true, backendReachable: true })
        .completionClaimsAllowed,
    ).toBe(false);
  });

  it('BPA-SECURITY-OPERATIONS D3 BP-SECURITY-ROUND-AC-001: missing GPS, network or late sync cannot fabricate a completed round', async () => {
    const db = new SecurityOpsFakeDb();
    seedRound(db, ROUND, 900);
    seedRound(db, VARIANT, 901);
    seedRound(db, CONTROL, 902);
    seedRound(db, uuid(903), 903, OTHER_OFFICER);
    const rounds = new SecurityRoundObservationsService(
      db as unknown as PrismaService,
    );
    const me = d3ActorOf(OFFICER);

    // Three checkpoints captured offline with no fix, synced next day; one twice.
    for (const [n, cp] of [
      [1, 'Gate A'],
      [2, 'Gate B'],
      [3, 'Gate C'],
    ] as const) {
      const first = await rounds.record(me, ROUND, obs(n, cp), nextDay);
      expect(first.observation).toMatchObject({
        late: true,
        location_present: false,
        synced_at: nextDay,
      });
    }
    const replay = await rounds.record(
      me,
      ROUND,
      obs(2, 'Gate B'),
      new Date('2026-05-02T09:00:00Z'),
    );
    expect(replay.outcome).toBe('duplicate_reconciled');
    const stored = db
      .rows('security_round_observations')
      .filter((o) => o.round_id === ROUND);
    expect(stored).toHaveLength(3);
    expect(
      stored.every((o) => o.late === true && o.location_present === false),
    ).toBe(true);
    const view = await rounds.get(me, ROUND);
    expect(view.state).not.toBe('completed');
    expect(view.progress).toBe('3 of 3 checkpoints observed');
    expect(
      db
        .rows('security_round_assignments')
        .some((a) => 'completed' in a || 'completed_at' in a),
    ).toBe(false);

    // Variant: the third checkpoint is missing -> incomplete.
    await rounds.record(me, VARIANT, obs(11, 'Gate A', true), onTime);
    await rounds.record(me, VARIANT, obs(12, 'Gate B', true), onTime);
    const variant = await rounds.get(me, VARIANT);
    expect(variant.state).not.toBe('completed');
    expect(variant.missing).toEqual(['Gate C']);

    // Control: every observation satisfies the rule -> completed.
    for (const [n, cp] of [
      [21, 'Gate A'],
      [22, 'Gate B'],
      [23, 'Gate C'],
    ] as const) {
      await rounds.record(me, CONTROL, obs(n, cp, true), onTime);
    }
    expect((await rounds.get(me, CONTROL)).state).toBe('completed');

    // No unrelated learner, location or officer leaks into the response.
    const body = JSON.stringify(view);
    expect(body).not.toContain(OTHER_OFFICER);
    expect(body).not.toContain(LEARNER_REF);
    expect(body).not.toContain(uuid(903));
  });
});
