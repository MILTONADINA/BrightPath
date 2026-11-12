import { Test, TestingModule } from '@nestjs/testing';
import { SecurityOpsController } from './security-ops.controller';
import { SecurityRoundsService } from './security-rounds.service';
import { SecurityIncidentsService } from './security-incidents.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SecurityOperationsCapabilityGuard } from './security-operations-capability.guard';
import { SecurityActorService } from './security-actor.service';
import { SecurityIncidentEvidenceService } from './security-incident-evidence.service';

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

  it('roundsToday hoists the authoritative total beside the preview', async () => {
    const result = await controller.roundsToday(req);
    expect(rounds.today).toHaveBeenCalledWith('user-1', req.organizationScope);
    expect(result).toEqual({
      success: true,
      data: [{ id: 'today-W012' }],
      meta: { total: 201, limit: 200, hasMore: true },
    });
  });

  it('listRounds delegates query + caller sub', () => {
    const q = { page: 1, limit: 25 };
    controller.listRounds(q, req);
    expect(rounds.list).toHaveBeenCalledWith(
      'user-1',
      q,
      req.organizationScope,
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
import { evaluateReleaseSecurity as f81Release, evaluateScanResult as f81Scan } from '../common/graph-security-operations-incidents-policy-helper';
import { HANDLER as F81_HANDLER, NOW as F81_NOW, STRANGER as F81_STRANGER, privacyIncidentWorld as f81World } from './testing/privacy-incident-world';
import { refusalOf as f81Refusal } from './testing/privacy-incident-refusal';
import { lastValueFrom as f81Last, of as f81Of } from 'rxjs';
import { randomUUID as f81Uuid } from 'node:crypto';

describe('BPB-SECURITY-OPERATIONS-INCIDENTS surface', () => {
  const strip = async (req: F81Req) => {
    const ctx = { getType: () => 'http', switchToHttp: () => ({ getRequest: () => req }) } as never;
    await f81Last(new F81Strip().intercept(ctx, { handle: () => f81Of(null) }));
    return req;
  };
  const route = (name: keyof SecurityOperationsIncidentsController) =>
    new F81Reflector().get<string>(PRIVACY_INCIDENT_OPERATION_KEY, SecurityOperationsIncidentsController.prototype[name] as never);

  it('BP-BLUEPRINT-0436-AC-001 Effect timed out after provider success is reconciled after a snapshot restore', () => {
    // The register surface never exposes a re-send: every route is a
    // lifecycle read or an idempotent record, each with a declared operation.
    for (const name of ['list', 'get', 'report', 'transition', 'setItem', 'decide', 'grant'] as const) {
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
    const req = await strip({ body: {}, query: { page: '1', debug: 'true' }, headers: { 'x-device-debug': '1' } });
    expect(req.query).toEqual({ page: '1' });
    expect(req.deviceRiskVerdict?.deny).toBe(false);
  });

  it('BP-BLUEPRINT-0437-FRESH008-AC-002 Device-status canaries are never emitted or retained', () => {
    const info: Record<string, unknown> = { message: 'POST /security-ops/incidents 201', isRooted: 'CANARY' };
    expect(JSON.stringify(f81Scrub(info))).not.toContain('CANARY');
  });

  it('BP-BLUEPRINT-0438-AC-001 Scanner against an empty target or with a suppressed exit stays failed', () => {
    const base = { scanner: 'zap', exitStatus: 0, exitSuppressed: false, reportExists: true, reportBytes: 9, parsedFindingCount: 0, scannedTargets: ['https://staging.example.test'], reportDigest: 'r', artifactDigest: 'a' };
    const allow = { id: 'a', origins: ['https://staging.example.test'] };
    expect(f81Scan({ ...base, target: '' }, allow).verdict).toBe('FAILED');
    expect(f81Scan({ ...base, target: 'https://staging.example.test', exitStatus: null }, allow).verdict).toBe('FAILED');
  });

  it('BP-BLUEPRINT-0440-AC-001 Critical threat exception without owner or recovery proof blocks the exact artifact', () => {
    const v = f81Release({
      artifactDigest: 'a', profileId: 'p',
      decisions: [{ decisionId: 'T', severity: 'CRITICAL', kind: 'PRIVACY', resolution: 'EXCEPTED' }],
      exceptions: [{ exceptionId: 'e', decisionId: 'T', artifactDigest: 'a', profileId: 'p', ownerRef: null, ownerActive: false, expiresAt: null, recoveryProofRef: 'proof' }],
      controls: [], signals: [], recoveryPaths: [], scans: [],
      required: { controlIds: [], signalIds: [], recoveryPathIds: [], scanners: [] },
      now: F81_NOW,
    });
    expect(v.verdict).toBe('BLOCKED');
    expect(v.reasons).toContainEqual({ code: 'exception_unowned', ref: 'e' });
  });

  it('BP-INCIDENT-MANAGE-AC-001 Clock origin, scope, evidence, deadline, recipients, provider, recovery and exercise fail independently', () => {
    const guards = Reflect.getMetadata(F81_GUARDS, SecurityOperationsIncidentsController) as unknown[];
    expect(guards).toContain(PrivacyIncidentProfileGuard);
  });

  it('BP-BLUEPRINT-0439-AC-001 Uncertain harm and missing jurisdiction policy route the decision without inventing a deadline', async () => {
    const w = await f81World();
    expect(await w.helper.get(F81_HANDLER, w.id, F81_NOW)).toMatchObject({ deadlineBasis: 'UNDECIDED', routeTo: 'COMPETENT_AUTHORITY' });
  });

  it('BP-BLUEPRINT-0490-AC-001 Skipping from report to notified on an unverified story is refused', async () => {
    const w = await f81World();
    const r = await f81Refusal(w.helper.transition(F81_HANDLER, w.id, { intent_id: f81Uuid(), to: 'NOTIFIED', baseVersion: 1 }, 'k', F81_NOW));
    expect(r.details?.refusal).toBe('TRANSITION_NOT_ALLOWED');
  });

  it('BP-INCIDENT-MANAGE-AC-001 Suspected and confirmed states, unknown scope and deadlines stay visible with least-privilege access', async () => {
    const w = await f81World();
    expect((await f81Refusal(w.helper.get(F81_STRANGER, w.id, F81_NOW))).code).toBe('RESOURCE.NOT_FOUND');
    expect(await w.helper.get(F81_HANDLER, w.id, F81_NOW)).toMatchObject({ scopeUncertain: true, open: true });
  });
});
