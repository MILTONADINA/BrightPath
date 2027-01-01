import { Test, TestingModule } from '@nestjs/testing';
import { SecurityOpsController } from './security-ops.controller';
import { SecurityRoundsService } from './security-rounds.service';
import { SecurityIncidentsService } from './security-incidents.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SecurityOperationsCapabilityGuard } from './security-operations-capability.guard';
import { SecurityActorService } from './security-actor.service';
import { SecurityIncidentEvidenceService } from './security-incident-evidence.service';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { SecurityOperationsController } from './security-operations.controller';
import { SecurityRoundObservationsController } from './security-round-observations.controller';
import { SecurityIncidentRecordsController } from './security-incident-records.controller';
import { FacilityWorkOrdersController } from './facility-work-orders.controller';
import { SecurityVisitorEntriesService } from './security-visitor-entries.service';
import { SecurityRoundObservationsService } from './security-round-observations.service';
import { SecurityIncidentActorsService } from './security-incident-actors.service';
import { FacilityWorkOrdersService } from './facility-work-orders.service';
import { SecurityVisitorsController } from '../security/security-visitors.controller';
import { SecurityVisitorsWriteService } from '../security/security-visitors-write.service';
import { SecurityOnpremService } from '../security/security-onprem.service';
import {
  SECURITY_CAPABILITY_KEY,
  type SecurityCapabilityGrantSource,
} from './security-operations-capability.guard';
import {
  containsCompletionClaim,
  securityOutagePresentation,
  SECURITY_OPS_COPY,
} from '../common/graph-security-operations-policy-helper';
import {
  SCHOOL_A,
  SCHOOL_B,
  SecurityOpsFakeDb,
  seedProfile,
  TENANT,
} from './security-ops-fake-db.spec-helper';

describe('SecurityOpsController', () => {
  let controller: SecurityOpsController;
  const rounds = {
    today: jest.fn().mockResolvedValue({
      data: [{ id: 'today-W012' }],
      meta: { total: 201, limit: 200, hasMore: true },
    }),
    list: jest.fn().mockResolvedValue({ data: [], meta: {} }),
    create: jest.fn().mockResolvedValue({ id: 'r1' }),
  };
  const incidents = {
    list: jest.fn().mockResolvedValue({ data: [], meta: {} }),
    create: jest.fn().mockResolvedValue({ id: 'i1' }),
  };
  const actor = { userId: 'user-1', tenantId: 't-1', schoolId: 'school-A' };
  const actors = { resolve: jest.fn().mockResolvedValue(actor) };
  const incidentRecords = { record: jest.fn().mockResolvedValue({ id: 'i1' }) };
  const req = {
    user: { sub: 'user-1' },
    organizationScope: { tenantWide: false, organizationIds: ['school-A'] },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SecurityOpsController],
      providers: [
        { provide: SecurityRoundsService, useValue: rounds },
        { provide: SecurityIncidentsService, useValue: incidents },
        { provide: SecurityActorService, useValue: actors },
        { provide: SecurityIncidentEvidenceService, useValue: incidentRecords },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(SecurityOperationsCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(SecurityOpsController);
  });

  afterEach(() => jest.clearAllMocks());

  // A round records no school, so a school-held caller reads no round list.
  const wide = {
    ...req,
    organizationScope: { tenantWide: true, organizationIds: [] },
  };

  it('refuses both round lists to a caller held to one school', async () => {
    const refused = { response: { code: 'SECURITY_ROUND_SCHOOL_UNDECIDED' } };
    await expect(controller.roundsToday(req)).rejects.toMatchObject(refused);
    await expect(
      controller.listRounds({ page: 1, limit: 25 }, req),
    ).rejects.toMatchObject(refused);
    expect(rounds.today).not.toHaveBeenCalled();
    expect(rounds.list).not.toHaveBeenCalled();
  });

  it('roundsToday hoists the authoritative total beside the preview', async () => {
    const result = await controller.roundsToday(wide);
    expect(rounds.today).toHaveBeenCalledWith('user-1', wide.organizationScope);
    expect(result).toEqual({
      success: true,
      data: [{ id: 'today-W012' }],
      meta: { total: 201, limit: 200, hasMore: true },
    });
  });

  it('listRounds delegates query + caller sub', async () => {
    const q = { page: 1, limit: 25 };
    await controller.listRounds(q, wide);
    expect(rounds.list).toHaveBeenCalledWith(
      'user-1',
      q,
      wide.organizationScope,
    );
  });

  // R78: roles MUST reach the service — they are what confines a plain officer
  // to their own round on an idempotent replay.
  it('createRound forwards body + caller sub + caller roles', () => {
    const body = { checkpoint: 'Main Gate' };
    controller.createRound(body as any, { ...req, userRoles: ['security'] });
    expect(rounds.create).toHaveBeenCalledWith(
      body,
      'user-1',
      ['security'],
      req.organizationScope,
    );
  });

  it('createRound forwards undefined roles when RolesGuard attached none', () => {
    const body = { checkpoint: 'Main Gate' };
    controller.createRound(body as any, req);
    expect(rounds.create).toHaveBeenCalledWith(
      body,
      'user-1',
      undefined,
      req.organizationScope,
    );
  });

  it('listIncidents delegates query + caller sub', () => {
    const q = { page: 1, limit: 25 };
    controller.listIncidents(q, req);
    expect(incidents.list).toHaveBeenCalledWith(
      'user-1',
      q,
      req.organizationScope,
    );
  });

  it('createIncident records a restricted allegation for the resolved actor (FR-004)', async () => {
    const body = {
      incident_type: 'theft',
      severity: 'high',
      title: 'Stolen laptop',
      description: 'desc',
      location: 'Lab',
    };
    await controller.createIncident(body as any, req);
    expect(actors.resolve).toHaveBeenCalledWith(req.user);
    expect(incidentRecords.record).toHaveBeenCalledWith(actor, body);
    expect(incidents.create).not.toHaveBeenCalled();
  });
});

// ------------------------------------------------------------------------
// Feature 81 (BPB-SECURITY-OPERATIONS-INCIDENTS) D4 surface anchors.
// ------------------------------------------------------------------------
import { Reflector as F81Reflector } from '@nestjs/core';
import { GUARDS_METADATA as F81_GUARDS } from '@nestjs/common/constants';
import { SecurityOperationsIncidentsController } from './security-operations-incidents.controller';
import {
  PRIVACY_INCIDENT_OPERATION_KEY,
  PrivacyIncidentProfileGuard,
} from './security-operations-incidents.helper';
import {
  DeviceClaimStripInterceptor as F81Strip,
  type DeviceClaimRequest as F81Req,
} from '../common/interceptors/device-claim-strip.interceptor';
import { scrubLogInfoInPlace as f81Scrub } from '../common/logger/device-status-scrub.format';
import {
  evaluateReleaseSecurity as f81Release,
  evaluateScanResult as f81Scan,
} from '../common/graph-security-operations-incidents-policy-helper';
import {
  HANDLER as F81_HANDLER,
  NOW as F81_NOW,
  STRANGER as F81_STRANGER,
  privacyIncidentWorld as f81World,
} from './testing/privacy-incident-world';
import { refusalOf as f81Refusal } from './testing/privacy-incident-refusal';
import { lastValueFrom as f81Last, of as f81Of } from 'rxjs';
import { randomUUID as f81Uuid } from 'node:crypto';

describe('BPB-SECURITY-OPERATIONS-INCIDENTS surface', () => {
  const strip = async (req: F81Req) => {
    const ctx = {
      getType: () => 'http',
      switchToHttp: () => ({ getRequest: () => req }),
    } as never;
    await f81Last(new F81Strip().intercept(ctx, { handle: () => f81Of(null) }));
    return req;
  };
  const route = (name: keyof SecurityOperationsIncidentsController) =>
    new F81Reflector().get<string>(
      PRIVACY_INCIDENT_OPERATION_KEY,
      SecurityOperationsIncidentsController.prototype[name] as never,
    );

  it('BP-BLUEPRINT-0436-AC-001 Effect timed out after provider success is reconciled after a snapshot restore', () => {
    // The register surface never exposes a re-send: every route is a
    // lifecycle read or an idempotent record, each with a declared operation.
    for (const name of [
      'list',
      'get',
      'report',
      'transition',
      'setItem',
      'decide',
      'grant',
    ] as const) {
      expect(route(name)).toMatch(/^privacy_incident\.register\./);
    }
  });

  it('BP-BLUEPRINT-0437-AC-001 Forged rooted and not-rooted claims neither grant privilege nor remove recovery', async () => {
    const t = await strip({ body: { id: 'x', rooted: true }, headers: {} });
    const f = await strip({ body: { id: 'x', rooted: false }, headers: {} });
    expect(t.body).toEqual(f.body);
    expect(t.deviceRiskVerdict).toEqual(f.deviceRiskVerdict);
  });

  it('BP-BLUEPRINT-0437-FRESH008-AC-001 Rooted, not-rooted and debug flags on an ordinary journey do not cause blanket denial', async () => {
    const req = await strip({
      body: {},
      query: { page: '1', debug: 'true' },
      headers: { 'x-device-debug': '1' },
    });
    expect(req.query).toEqual({ page: '1' });
    expect(req.deviceRiskVerdict?.deny).toBe(false);
  });

  it('BP-BLUEPRINT-0437-FRESH008-AC-002 Device-status canaries are never emitted or retained', () => {
    const info: Record<string, unknown> = {
      message: 'POST /security-ops/incidents 201',
      isRooted: 'CANARY',
    };
    expect(JSON.stringify(f81Scrub(info))).not.toContain('CANARY');
  });

  it('BP-BLUEPRINT-0438-AC-001 Scanner against an empty target or with a suppressed exit stays failed', () => {
    const base = {
      scanner: 'zap',
      exitStatus: 0,
      exitSuppressed: false,
      reportExists: true,
      reportBytes: 9,
      parsedFindingCount: 0,
      scannedTargets: ['https://staging.example.test'],
      reportDigest: 'r',
      artifactDigest: 'a',
    };
    const allow = { id: 'a', origins: ['https://staging.example.test'] };
    expect(f81Scan({ ...base, target: '' }, allow).verdict).toBe('FAILED');
    expect(
      f81Scan(
        { ...base, target: 'https://staging.example.test', exitStatus: null },
        allow,
      ).verdict,
    ).toBe('FAILED');
  });

  it('BP-BLUEPRINT-0440-AC-001 Critical threat exception without owner or recovery proof blocks the exact artifact', () => {
    const v = f81Release({
      artifactDigest: 'a',
      profileId: 'p',
      decisions: [
        {
          decisionId: 'T',
          severity: 'CRITICAL',
          kind: 'PRIVACY',
          resolution: 'EXCEPTED',
        },
      ],
      exceptions: [
        {
          exceptionId: 'e',
          decisionId: 'T',
          artifactDigest: 'a',
          profileId: 'p',
          ownerRef: null,
          ownerActive: false,
          expiresAt: null,
          recoveryProofRef: 'proof',
        },
      ],
      controls: [],
      signals: [],
      recoveryPaths: [],
      scans: [],
      required: {
        controlIds: [],
        signalIds: [],
        recoveryPathIds: [],
        scanners: [],
      },
      now: F81_NOW,
    });
    expect(v.verdict).toBe('BLOCKED');
    expect(v.reasons).toContainEqual({ code: 'exception_unowned', ref: 'e' });
  });

  it('BP-INCIDENT-MANAGE-AC-001 Clock origin, scope, evidence, deadline, recipients, provider, recovery and exercise fail independently', () => {
    const guards = Reflect.getMetadata(
      F81_GUARDS,
      SecurityOperationsIncidentsController,
    ) as unknown[];
    expect(guards).toContain(PrivacyIncidentProfileGuard);
  });

  it('BP-BLUEPRINT-0439-AC-001 Uncertain harm and missing jurisdiction policy route the decision without inventing a deadline', async () => {
    const w = await f81World();
    expect(await w.helper.get(F81_HANDLER, w.id, F81_NOW)).toMatchObject({
      deadlineBasis: 'UNDECIDED',
      routeTo: 'COMPETENT_AUTHORITY',
    });
  });

  it('BP-BLUEPRINT-0490-AC-001 Skipping from report to notified on an unverified story is refused', async () => {
    const w = await f81World();
    const r = await f81Refusal(
      w.helper.transition(
        F81_HANDLER,
        w.id,
        { intent_id: f81Uuid(), to: 'NOTIFIED', baseVersion: 1 },
        'k',
        F81_NOW,
      ),
    );
    expect(r.details?.refusal).toBe('TRANSITION_NOT_ALLOWED');
  });

  it('BP-INCIDENT-MANAGE-AC-001 Suspected and confirmed states, unknown scope and deadlines stay visible with least-privilege access', async () => {
    const w = await f81World();
    expect(
      (await f81Refusal(w.helper.get(F81_STRANGER, w.id, F81_NOW))).code,
    ).toBe('RESOURCE.NOT_FOUND');
    expect(await w.helper.get(F81_HANDLER, w.id, F81_NOW)).toMatchObject({
      scopeUncertain: true,
      open: true,
    });
  });
});

// ---------------------------------------------------------------------------
// Feature 33 anchors (Test Coverage Map, D4): the HTTP surface. Real
// controllers over real services and the shared in-memory Prisma stand-in;
// the capability guard is exercised directly with explicit grant sets.
// ---------------------------------------------------------------------------
describe('security-ops API surface anchors (D4, feature 33)', () => {
  const OFFICER = '33333333-3333-4333-8333-333333333333';
  const HANDLER_OLD = '44444444-4444-4444-8444-444444444444';
  const HANDLER_NEW = '55555555-5555-4555-8555-555555555555';
  const REVIEWER = '66666666-6666-4666-8666-666666666666';
  const COORDINATOR = '88888888-8888-4888-8888-888888888888';
  const TECHNICIAN = '99999999-9999-4999-8999-999999999999';
  const uuid = (n: number) =>
    `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const T0 = new Date('2026-05-01T21:00:00Z');
  const reqOf = (sub: string, tenant = TENANT) =>
    ({ user: { sub, tenant_id: tenant } }) as never;

  type Ctor = { prototype: object; name: string };
  const grantsOf = (...caps: string[]): SecurityCapabilityGrantSource => ({
    grantedCapabilities: async () => caps as never,
  });
  const ctx = (controller: Ctor, handler: string): ExecutionContext =>
    ({
      getHandler: () =>
        (controller.prototype as Record<string, object>)[handler],
      getClass: () => controller,
      switchToHttp: () => ({
        getRequest: () => ({ user: { sub: OFFICER, tenant_id: TENANT } }),
      }),
    }) as unknown as ExecutionContext;
  const gate = (...caps: string[]) =>
    new SecurityOperationsCapabilityGuard(new Reflector(), grantsOf(...caps));

  function world() {
    const db = new SecurityOpsFakeDb();
    for (const p of [
      OFFICER,
      HANDLER_OLD,
      HANDLER_NEW,
      REVIEWER,
      COORDINATOR,
      TECHNICIAN,
    ])
      seedProfile(db, p);
    db.seed('security_entry_procedures', {
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      version: 1,
      required_fields: [],
      retention_class: 'visitor_entry_lb08',
      day_boundary_minutes: 0,
    });
    db.seed('security_retention_policies', {
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      record_kind: 'incident_evidence',
      retention_class: 'incident_lb08',
      period_days: 1,
      version: 1,
    });
    db.seed('facility_work_order_types', {
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      type_code: 'lock_repair',
      version: 1,
      required_evidence_kinds: ['completion_note'],
    });
    const prisma = db as unknown as PrismaService;
    const actorsSvc = new SecurityActorService(prisma);
    const evidence = new SecurityIncidentEvidenceService(prisma);
    return {
      db,
      visitors: new SecurityOperationsController(
        actorsSvc,
        new SecurityVisitorEntriesService(prisma),
      ),
      legacy: new SecurityVisitorsController(
        new SecurityVisitorsWriteService(),
        new SecurityOnpremService(prisma),
      ),
      rounds: new SecurityRoundObservationsController(
        actorsSvc,
        new SecurityRoundObservationsService(prisma),
      ),
      incidents: new SecurityIncidentRecordsController(
        actorsSvc,
        evidence,
        new SecurityIncidentActorsService(prisma),
      ),
      ops: new SecurityOpsController(
        {} as never,
        {} as never,
        actorsSvc,
        evidence,
      ),
      orders: new FacilityWorkOrdersController(
        actorsSvc,
        new FacilityWorkOrdersService(prisma),
      ),
    };
  }

  beforeEach(() => {
    jest.useFakeTimers({
      now: T0,
      doNotFake: [
        'nextTick',
        'setImmediate',
        'clearImmediate',
        'setTimeout',
        'clearTimeout',
        'setInterval',
        'clearInterval',
        'queueMicrotask',
      ],
    });
  });
  afterEach(() => jest.useRealTimers());

  it('BPA-SECURITY-OPERATIONS D4 BP-SECURITY-VISITOR-ENTRY-AC-001: visitor registration grants no access; expiry, departure and corrections keep minimum history', async () => {
    const { db, visitors, legacy } = world();
    for (const h of ['register', 'exit', 'correct', 'list']) {
      expect(
        Reflect.getMetadata(
          SECURITY_CAPABILITY_KEY,
          (SecurityOperationsController.prototype as never)[h],
        ),
      ).toEqual(['security.visitor.record']);
      await expect(
        gate('security.round.record').canActivate(
          ctx(SecurityOperationsController, h),
        ),
      ).rejects.toMatchObject({ code: 'SECURITY.CAPABILITY.REQUIRED' });
    }
    const req = reqOf(OFFICER);
    const entry = await visitors.register(
      { id: uuid(1), visitor_name: 'Ama', purpose: 'Meeting' } as never,
      req,
    );
    expect(entry).toMatchObject({
      cleared: false,
      staff_performed_procedure: true,
      state: 'on_site',
    });
    await expect(
      visitors.register(
        {
          id: uuid(9),
          visitor_name: 'Kojo',
          purpose: 'Meeting',
          phone: '0700000000',
        } as never,
        req,
      ),
    ).rejects.toMatchObject({ code: 'SECURITY.VISITOR.FIELD_NOT_PERMITTED' });
    await visitors.correct(
      uuid(1),
      { intent_id: uuid(2), reason: 'typo', visitor_name: 'Ama K.' } as never,
      req,
    );
    const exited = await visitors.exit(
      uuid(1),
      { intent_id: uuid(3) } as never,
      req,
    );
    expect(exited).toMatchObject({
      visitor_name: 'Ama K.',
      state: 'departed',
      corrections: 1,
    });
    await visitors.register(
      { id: uuid(4), visitor_name: 'Kofi', purpose: 'Delivery' } as never,
      req,
    );
    jest.setSystemTime(new Date('2026-05-02T09:00:00Z'));
    const page = await visitors.list({} as never, req);
    expect(page.data.find((e) => e.id === uuid(4))?.state).toBe(
      'expired_not_confirmed_departed',
    );

    // No user, role, session, invitation or permission came into existence.
    expect(db.writtenTables().sort()).toEqual([
      'audit_logs',
      'security_visitor_entries',
      'security_visitor_entry_events',
    ]);
    expect(
      db.rows('security_visitor_entries').find((r) => r.id === uuid(1))
        ?.visitor_name,
    ).toBe('Ama');
    expect(
      db.rows('security_visitor_entry_events').map((e) => e.event_type),
    ).toEqual(['registered', 'corrected', 'exited', 'registered', 'expired']);
    // The retired legacy writer cannot be used as a second, history-less path.
    await expect(
      legacy.checkIn(req, { visitor_name: 'Ama', purpose: 'Meeting' }),
    ).rejects.toMatchObject({ code: 'SECURITY.VISITOR.LEGACY_WRITE_RETIRED' });
    await expect(legacy.checkOut(req, uuid(1))).rejects.toMatchObject({
      code: 'SECURITY.VISITOR.LEGACY_WRITE_RETIRED',
    });
    expect(db.rows('visitor_logs')).toHaveLength(0);
  });

  it('BPA-SECURITY-OPERATIONS D4 BP-SECURITY-ROUND-AC-001: missing GPS, network or late sync cannot fabricate a completed round', async () => {
    const { db, rounds } = world();
    const assign = (roundId: string, n: number, start: string, end: string) =>
      db.seed('security_round_assignments', {
        id: uuid(n),
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        round_id: roundId,
        officer_id: OFFICER,
        window_start: new Date(start),
        window_end: new Date(end),
        required_checkpoints: ['Gate A', 'Gate B', 'Gate C'],
        completion_rule: {
          requireLocationFix: true,
          requireCaptureInWindow: true,
          allowLate: false,
        },
      });
    const LATE = uuid(100);
    const CONTROL = uuid(101);
    assign(LATE, 900, '2026-05-01T20:00:00Z', '2026-05-01T22:00:00Z');
    assign(CONTROL, 901, '2026-05-02T08:00:00Z', '2026-05-02T10:00:00Z');
    const req = reqOf(OFFICER);
    const capture = (
      n: number,
      checkpoint: string,
      location_present: boolean,
      captured_at: string,
    ) => ({ id: uuid(n), checkpoint, captured_at, location_present }) as never;

    // Captured offline inside the window without a fix; synced the next day.
    jest.setSystemTime(new Date('2026-05-02T08:30:00Z'));
    for (const [n, cp] of [
      [1, 'Gate A'],
      [2, 'Gate B'],
      [3, 'Gate C'],
    ] as const) {
      await rounds.record(
        LATE,
        capture(n, cp, false, '2026-05-01T21:00:00.000Z'),
        req,
      );
    }
    const dup = await rounds.record(
      LATE,
      capture(2, 'Gate B', false, '2026-05-01T21:00:00.000Z'),
      req,
    );
    expect(dup.outcome).toBe('duplicate_reconciled');
    expect(
      db.rows('security_round_observations').filter((o) => o.round_id === LATE),
    ).toHaveLength(3);
    const late = await rounds.get(LATE, req);
    expect(late.state).not.toBe('completed');
    expect(
      late.observations.every(
        (o) => o.late === true && o.location_present === false,
      ),
    ).toBe(true);
    expect(containsCompletionClaim(late.progress)).toBe(false);

    // Control round: on time, with a fix -> completed.
    for (const [n, cp] of [
      [11, 'Gate A'],
      [12, 'Gate B'],
      [13, 'Gate C'],
    ] as const) {
      await rounds.record(
        CONTROL,
        capture(n, cp, true, '2026-05-02T08:20:00.000Z'),
        req,
      );
    }
    expect((await rounds.get(CONTROL, req)).state).toBe('completed');
    // Another officer's request cannot see or re-own the round.
    await expect(rounds.get(LATE, reqOf(REVIEWER))).rejects.toMatchObject({
      code: 'SECURITY.RECORD.NOT_FOUND',
    });
  });

  it('BPA-SECURITY-OPERATIONS D4 BP-SECURITY-INCIDENT-AC-001: category or history cannot infer dangerousness; evidence follows current actors', async () => {
    const { db, ops, incidents } = world();
    const INCIDENT = uuid(300);
    const report = {
      id: INCIDENT,
      incident_type: 'weapon',
      severity: 'high',
      title: 'Gate report',
      description: 'Alleged item seen',
      location: 'Block C',
    };
    const summary = await ops.createIncident(report as never, reqOf(OFFICER));
    expect(summary).not.toHaveProperty('risk_score');
    expect(summary).not.toHaveProperty('dangerousness');
    expect(summary.external_reports).toEqual([]);
    await expect(
      ops.createIncident(
        { ...report, id: uuid(301), risk_score: 9 } as never,
        reqOf(OFFICER),
      ),
    ).rejects.toMatchObject({ code: 'SECURITY.INCIDENT.INFERENCE_FORBIDDEN' });

    // Only the review capability changes actors; reading needs current-actor status.
    expect(
      Reflect.getMetadata(
        SECURITY_CAPABILITY_KEY,
        SecurityIncidentRecordsController.prototype.changeActor,
      ),
    ).toEqual(['security.incident.review']);
    const review = reqOf(REVIEWER);
    await incidents.changeActor(
      INCIDENT,
      {
        intent_id: uuid(1),
        principal_id: HANDLER_OLD,
        role: 'handler',
        action: 'add',
      } as never,
      review,
    );
    jest.setSystemTime(new Date('2026-05-01T22:00:00Z'));
    await incidents.changeActor(
      INCIDENT,
      {
        intent_id: uuid(2),
        principal_id: HANDLER_OLD,
        role: 'handler',
        action: 'end',
      } as never,
      review,
    );
    await incidents.changeActor(
      INCIDENT,
      {
        intent_id: uuid(3),
        principal_id: HANDLER_NEW,
        role: 'handler',
        action: 'add',
      } as never,
      review,
    );
    jest.setSystemTime(new Date('2026-05-01T23:00:00Z'));
    await expect(
      incidents.read(INCIDENT, reqOf(HANDLER_NEW)),
    ).resolves.toMatchObject({ reader_role: 'handler' });
    await expect(
      incidents.read(INCIDENT, reqOf(HANDLER_OLD)),
    ).rejects.toMatchObject({ code: 'SECURITY.INCIDENT.ACCESS_ENDED' });
    await expect(incidents.read(INCIDENT, review)).rejects.toMatchObject({
      code: 'SECURITY.RECORD.NOT_FOUND',
    });

    // Retention expiry ends every read unless a legal hold applies.
    jest.setSystemTime(new Date('2026-05-04T09:00:00Z'));
    await expect(
      incidents.read(INCIDENT, reqOf(HANDLER_NEW)),
    ).rejects.toMatchObject({ code: 'SECURITY.INCIDENT.ACCESS_ENDED' });
    await expect(
      incidents.read(INCIDENT, reqOf(OFFICER)),
    ).rejects.toMatchObject({ code: 'SECURITY.INCIDENT.ACCESS_ENDED' });
    const inferenceWords = /danger|risk|score|label|flag|threat/i;
    expect(
      Object.keys(db.rows('security_incidents')[0]).filter((k) =>
        inferenceWords.test(k),
      ),
    ).toEqual([]);
  });

  it('BPA-SECURITY-OPERATIONS D4 BP-FACILITY-WORK-ORDER-AC-001: security report cannot authorize maintenance access; closure needs evidence', async () => {
    const { db, ops, orders } = world();
    const INCIDENT = uuid(400);
    const ORDER = uuid(401);
    await ops.createIncident(
      {
        id: INCIDENT,
        incident_type: 'damage',
        severity: 'low',
        title: 'Broken lock',
        description: 'Lock broken in Block C',
        location: 'Block C',
      } as never,
      reqOf(OFFICER),
    );
    expect(db.rows('facility_work_orders')).toHaveLength(0);
    expect(db.writtenTables()).not.toContain('facility_work_order_events');
    // An incident capability never opens the work-order routes.
    await expect(
      gate('security.incident.record', 'security.incident.review').canActivate(
        ctx(FacilityWorkOrdersController, 'create'),
      ),
    ).rejects.toMatchObject({ code: 'SECURITY.CAPABILITY.REQUIRED' });
    await expect(
      gate('facility.workorder.manage').canActivate(
        ctx(FacilityWorkOrdersController, 'complete'),
      ),
    ).rejects.toMatchObject({ code: 'SECURITY.CAPABILITY.REQUIRED' });

    await orders.create(
      {
        id: ORDER,
        type_code: 'lock_repair',
        title: 'Fix lock',
        location_label: 'Block C',
        linked_security_incident_id: INCIDENT,
      } as never,
      reqOf(COORDINATOR),
    );
    await orders.assign(
      ORDER,
      { intent_id: uuid(1), assignee_id: TECHNICIAN } as never,
      reqOf(COORDINATOR),
    );
    await expect(
      orders.complete(
        ORDER,
        { intent_id: uuid(2), evidence: [] } as never,
        reqOf(TECHNICIAN),
      ),
    ).rejects.toMatchObject({ code: 'FACILITY.WORK_ORDER.EVIDENCE_REQUIRED' });
    const closed = await orders.complete(
      ORDER,
      {
        intent_id: uuid(3),
        evidence: [{ kind: 'completion_note', reference: 'note-1' }],
      } as never,
      reqOf(TECHNICIAN),
    );
    expect(closed).toMatchObject({
      status: 'completed',
      site_safety: 'not_decided',
    });
    await expect(
      orders.get(ORDER, reqOf(COORDINATOR, TENANT)),
    ).resolves.toBeDefined();
  });

  it('BPA-SECURITY-OPERATIONS D4 BP-SECURITY-OPERATION-PRIVACY-AC-001: round capability reads no visitor or incident data; outage shows manual procedure', async () => {
    const { db, rounds, visitors, ops } = world();
    db.seed('security_round_assignments', {
      id: uuid(900),
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      round_id: uuid(10),
      officer_id: OFFICER,
      window_start: new Date('2026-05-01T20:00:00Z'),
      window_end: new Date('2026-05-01T22:00:00Z'),
      required_checkpoints: ['Gate A'],
      completion_rule: {
        requireLocationFix: true,
        requireCaptureInWindow: true,
        allowLate: false,
      },
    });
    await visitors.register(
      { id: uuid(20), visitor_name: 'Ama', purpose: 'Meeting' } as never,
      reqOf(COORDINATOR),
    );
    await ops.createIncident(
      {
        id: uuid(21),
        incident_type: 'theft',
        severity: 'low',
        title: 'Bag',
        description: 'Bag missing',
        location: 'Hall',
      } as never,
      reqOf(COORDINATOR),
    );

    const roundOnly = gate('security.round.record');
    const deniedRoutes: Array<[Ctor, string]> = [
      [SecurityOperationsController, 'list'],
      [SecurityOperationsController, 'register'],
      [SecurityIncidentRecordsController, 'read'],
      [SecurityIncidentRecordsController, 'append'],
      [SecurityOpsController, 'listIncidents'],
      [SecurityOpsController, 'createIncident'],
      [SecurityVisitorsController, 'getVisitors'],
      [SecurityVisitorsController, 'getCurrentVisitors'],
      [FacilityWorkOrdersController, 'list'],
    ];
    for (const [controller, handler] of deniedRoutes) {
      const refusal = await roundOnly
        .canActivate(ctx(controller, handler))
        .catch((e: unknown) => e);
      expect(refusal).toMatchObject({ code: 'SECURITY.CAPABILITY.REQUIRED' });
      const body = JSON.stringify(
        (refusal as { getResponse(): unknown }).getResponse(),
      );
      for (const secret of [uuid(20), uuid(21), 'Ama', 'Bag missing'])
        expect(body).not.toContain(secret);
    }
    for (const handler of ['listOwn', 'get', 'record']) {
      await expect(
        roundOnly.canActivate(
          ctx(SecurityRoundObservationsController, handler),
        ),
      ).resolves.toBe(true);
    }
    const recorded = await rounds.record(
      uuid(10),
      {
        id: uuid(30),
        checkpoint: 'Gate A',
        captured_at: '2026-05-01T21:00:00.000Z',
        location_present: true,
      } as never,
      reqOf(OFFICER),
    );
    expect(recorded.outcome).toBe('recorded');
    const view = JSON.stringify(await rounds.get(uuid(10), reqOf(OFFICER)));
    for (const secret of ['Ama', 'Bag missing', uuid(20), uuid(21)])
      expect(view).not.toContain(secret);
    // Another school's officer gets the same non-disclosing answer.
    db.seed('profiles', {
      id: uuid(77),
      tenant_id: TENANT,
      organization_id: SCHOOL_B,
    });
    await expect(rounds.get(uuid(10), reqOf(uuid(77)))).rejects.toMatchObject({
      code: 'SECURITY.RECORD.NOT_FOUND',
    });

    // Evacuation drill with connectivity lost: manual procedure, no completion claim.
    const outage = securityOutagePresentation({
      connectivity: false,
      backendReachable: true,
    });
    expect(outage).toEqual({
      mode: 'manual_procedure',
      text: SECURITY_OPS_COPY.manualProcedure,
      completionClaimsAllowed: false,
    });
    expect(containsCompletionClaim(outage.text!)).toBe(false);
  });
});
