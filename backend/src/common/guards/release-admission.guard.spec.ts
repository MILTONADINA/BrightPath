import {
  ExecutionContext,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ReleaseOperationDisabled } from '../decorators/release-operation-disabled.decorator';
import { ClinicVisitsController } from '../../clinic-visits/clinic-visits.controller';
import {
  ReleaseAdmissionGuard,
  isReleaseRestrictedRuntime,
} from './release-admission.guard';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../decorators/release-authority-probe.decorator';
import { HttpExceptionFilter } from '../filters/http-exception.filter';
import {
  ambiguousSideStatePairs,
  decideOperation,
  implicitEnrolments,
  OUTCOME_SAFE_ACTION,
  outcomeForCode,
  projectNavigation,
  resolveAudience,
  unadmittedExposures,
} from '../graph-ux-journeys-policy-helper';
import {
  RELEASE_JOURNEY_KEY,
  SIGNED_RELEASE_PROFILE_AUTHORITY,
  attendanceNarrowingVerdict,
  releaseEvidenceDecision,
  releaseRuntimeEnvironment,
  type ReleaseEvidenceReader,
  type ReleaseEvidenceSnapshot,
} from './release-evidence-admission.helper';
import type { UxEvidenceRecord } from '../ux/ux-evidence-gate.helper';
import { buildApiAuthorityInventoryReport } from '../api-inventory/api-authority-inventory.report';
import type { ApiAuthorityOpenApiDocument } from '../api-inventory/api-authority-inventory.types';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { effectHarness } from '../api-replay/api-replay-effect.spec-helper';
import { NoSignedReleaseProfile } from '../api-replay/api-replay-effect.ports';
import { WORKFLOW_TRANSITION_KEY } from '../decorators/workflow-transition.decorator';
import {
  decideWorkflowOutcomeReachability,
  evaluateWorkflowOutcomeAdmission,
} from '../graph-workflow-contract-policy-helper';
import { WORKFLOW_APPROVED_ATOMIC_ROWS } from '../workflow-contract/workflow-contract.approved-rows';
import { releaseAuthorityUnavailable } from './release-admission.guard';

describe('ReleaseAdmissionGuard (INV-AUTHZ-028)', () => {
  const originalEnvironment = { ...process.env };
  let reflector: { getAllAndOverride: jest.Mock };
  let guard: ReleaseAdmissionGuard;

  const handler = function handler() {};
  const controller = class Controller {};
  const context = {
    getHandler: jest.fn(() => handler),
    getClass: jest.fn(() => controller),
  } as unknown as ExecutionContext;

  beforeEach(() => {
    process.env = { ...originalEnvironment };
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    reflector = { getAllAndOverride: jest.fn().mockReturnValue(undefined) };
    guard = new ReleaseAdmissionGuard(reflector as unknown as Reflector);
  });

  afterAll(() => {
    process.env = originalEnvironment;
  });

  it.each([
    [{ NODE_ENV: 'production' }, true],
    [{ NODE_ENV: 'test', VERCEL: '1' }, true],
    [{ NODE_ENV: 'test', VERCEL_ENV: 'preview' }, true],
    [{ NODE_ENV: 'development' }, false],
    [{ NODE_ENV: 'test' }, false],
  ])('classifies release runtime %o as %s', (environment, expected) => {
    expect(isReleaseRestrictedRuntime(environment)).toBe(expected);
  });

  it('allows product operations only in a non-deployed development/test runtime', () => {
    process.env.NODE_ENV = 'test';

    expect(guard.canActivate(context)).toBe(true);
    expect(reflector.getAllAndOverride).not.toHaveBeenCalledWith(
      RELEASE_AUTHORITY_PROBE_KEY,
      expect.anything(),
    );
  });

  describe('FR-009 per-operation disabled gate', () => {
    const realGuard = () => new ReleaseAdmissionGuard(new Reflector());

    it.each([
      ['development', { NODE_ENV: 'development' }],
      ['test', { NODE_ENV: 'test' }],
      ['production', { NODE_ENV: 'production' }],
    ])(
      'FR-009 answers the legacy clinic-visits controller with 404 RELEASE.OPERATION.DISABLED in %s',
      (_label, environment) => {
        process.env.NODE_ENV = environment.NODE_ENV;
        const ctx = {
          getHandler: () => ClinicVisitsController.prototype.findAll,
          getClass: () => ClinicVisitsController,
        } as unknown as ExecutionContext;

        expect(() => realGuard().canActivate(ctx)).toThrow(NotFoundException);
        try {
          realGuard().canActivate(ctx);
        } catch (error) {
          expect((error as NotFoundException).getResponse()).toMatchObject({
            statusCode: 404,
            code: 'RELEASE.OPERATION.DISABLED',
          });
        }
      },
    );

    it('FR-009 marks a handler-level operation with the disabled key before any other check', () => {
      process.env.NODE_ENV = 'test';
      class Marked {
        @ReleaseOperationDisabled('example')
        handle() {
          return undefined;
        }
      }
      const ctx = {
        getHandler: () => Marked.prototype.handle,
        getClass: () => Marked,
      } as unknown as ExecutionContext;

      expect(() => realGuard().canActivate(ctx)).toThrow(NotFoundException);
    });
  });

  it.each([
    ['production NODE_ENV', { NODE_ENV: 'production' }],
    ['Vercel runtime', { NODE_ENV: 'test', VERCEL: '1' }],
    ['Vercel environment', { NODE_ENV: 'test', VERCEL_ENV: 'preview' }],
  ])('denies every unmarked operation in a %s', (_label, environment) => {
    process.env.NODE_ENV = environment.NODE_ENV;
    if ('VERCEL' in environment) process.env.VERCEL = environment.VERCEL;
    if ('VERCEL_ENV' in environment) {
      process.env.VERCEL_ENV = environment.VERCEL_ENV;
    }

    expect(() => guard.canActivate(context)).toThrow(
      ServiceUnavailableException,
    );
    expect(() => guard.canActivate(context)).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: 'RELEASE_AUTHORITY_UNAVAILABLE',
        }),
      }),
    );
  });

  it('allows only an explicitly marked tenant-data-free probe in production', () => {
    process.env.NODE_ENV = 'production';
    reflector.getAllAndOverride.mockImplementation((key: string) =>
      key === RELEASE_AUTHORITY_PROBE_KEY ? true : undefined,
    );

    expect(guard.canActivate(context)).toBe(true);
    expect(reflector.getAllAndOverride).toHaveBeenCalledWith(
      RELEASE_AUTHORITY_PROBE_KEY,
      [handler, controller],
    );
  });

  it('does not treat generic public-route metadata as release authority', () => {
    process.env.NODE_ENV = 'production';
    reflector.getAllAndOverride.mockImplementation((key: string) =>
      key === 'isPublic' ? true : undefined,
    );

    expect(() => guard.canActivate(context)).toThrow(
      ServiceUnavailableException,
    );
  });
});

/**
 * Feature 40 D4 anchor (features/feature-40-ux-accessibility.md, Test
 * Coverage Map). Per the Anchor scope notes this proves only the server
 * facet: design approval alone cannot close release acceptance. The portal
 * release-gate journey is the D3 Playwright case.
 */
describe('BPA-UX-ACCESSIBILITY D4', () => {
  const originalEnvironment = { ...process.env };
  const JOURNEY = 'portal.attendance.register';
  const handler = function commitRegister() {};
  const controller = class AttendanceController {};
  const context = {
    getHandler: () => handler,
    getClass: () => controller,
  } as unknown as ExecutionContext;
  const digest = (n: number) => n.toString(16).padStart(64, '0');

  const record = (
    kind: UxEvidenceRecord['kind'],
    extra: Partial<UxEvidenceRecord> = {},
  ): UxEvidenceRecord => ({
    journey_id: JOURNEY,
    kind,
    artifact_digest: digest(kind.length + 1),
    device: null,
    locale: 'en',
    result: 'PASS',
    recorded_at: '2026-11-12T08:00:00.000Z',
    ...extra,
  });

  const reflectorFor = (journey: string | undefined) =>
    ({
      getAllAndOverride: jest.fn((key: string) =>
        key === RELEASE_JOURNEY_KEY ? journey : undefined,
      ),
    }) as unknown as Reflector;

  const readerOf = (snapshot: ReleaseEvidenceSnapshot | null) => {
    const reader: ReleaseEvidenceReader & { snapshot: jest.Mock } = {
      snapshot: jest.fn(() => snapshot),
    };
    return reader;
  };

  beforeEach(() => {
    process.env = { ...originalEnvironment };
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    process.env.NODE_ENV = 'production';
  });

  afterAll(() => {
    process.env = originalEnvironment;
  });

  it('BP-UX-DESIGN-RELEASE-GATES-AC-001: reviewed wireflow cannot close release acceptance', () => {
    const environment = releaseRuntimeEnvironment(process.env);
    const claim = {
      journey_id: JOURNEY,
      environment,
      required_locales: ['en'],
      evidenced_facets: [],
      rollback_rehearsal_digest: null,
      outcome_signals_approved: false,
    };

    // Given a journey with an approved wireflow and nothing else.
    const wireflowOnly: ReleaseEvidenceSnapshot = {
      claim,
      records: [record('WIREFLOW_REVIEW')],
    };
    const reader = readerOf(wireflowOnly);
    const guard = new ReleaseAdmissionGuard(reflectorFor(JOURNEY), reader);

    // Then implementation may proceed, but release acceptance is refused and
    // names every missing evidence class, including each required facet.
    const verdict = guard.evaluateJourneyCompletion(JOURNEY);
    expect(verdict.implementation_authorized).toBe(true);
    expect(verdict.release_accepted).toBe(false);
    expect(verdict.reason).toBe('RELEASE_EVIDENCE_INCOMPLETE');
    expect(verdict.missing).toEqual(
      expect.arrayContaining([
        'deployed_synthetic',
        'observation_window',
        'usability_session',
        'rollback_rehearsal',
        'outcome_signals',
        'facet:locale',
        'facet:state',
        'facet:accessibility',
        'facet:recovery',
        'facet:representative_task',
        'locale:en',
      ]),
    );
    // And the claimed journey's traffic is refused (fail closed, unchanged).
    expect(() => guard.canActivate(context)).toThrow(
      ServiceUnavailableException,
    );
    expect(() => guard.canActivate(context)).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: 'RELEASE_AUTHORITY_UNAVAILABLE',
        }),
      }),
    );
    expect(reader.snapshot).toHaveBeenCalledWith(JOURNEY, environment);

    // Insufficient artifacts never stand in for evidence: component tests,
    // screenshots, mockups and developer runs are ignored, as is a failing run.
    const artifactsOnly = guard.evaluateJourneyCompletion(JOURNEY, {
      claim,
      records: [
        record('WIREFLOW_REVIEW'),
        record('COMPONENT_TEST', { environment }),
        record('SCREENSHOT', { environment }),
        record('MOCKUP', { environment }),
        record('DEVELOPER_RUN', { environment }),
        record('DEPLOYED_SYNTHETIC', { environment, result: 'FAIL' }),
      ],
    });
    expect(artifactsOnly.release_accepted).toBe(false);
    expect(artifactsOnly.missing).toEqual(
      expect.arrayContaining(['deployed_synthetic', 'observation_window']),
    );

    // Each missing facet alone blocks the completion claim.
    const complete = (
      facets: ReleaseEvidenceSnapshot['claim']['evidenced_facets'],
    ) => ({
      claim: {
        ...claim,
        evidenced_facets: facets,
        rollback_rehearsal_digest: digest(99),
        outcome_signals_approved: true,
      },
      records: [
        record('WIREFLOW_REVIEW'),
        record('USABILITY_SESSION', { independent: true }),
        record('DEPLOYED_SYNTHETIC', { environment }),
        record('OBSERVATION_WINDOW', { environment }),
      ],
    });
    const all = [
      'locale',
      'state',
      'accessibility',
      'recovery',
      'representative_task',
    ] as const;
    for (const dropped of all) {
      const partial = guard.evaluateJourneyCompletion(
        JOURNEY,
        complete(all.filter((f) => f !== dropped)),
      );
      expect(partial.release_accepted).toBe(false);
      expect(partial.missing).toEqual([`facet:${dropped}`]);
    }

    // Evidence from another environment supports only that environment.
    const elsewhere = guard.evaluateJourneyCompletion(JOURNEY, {
      ...complete(all),
      claim: { ...complete(all).claim, environment: 'vercel:preview' },
    });
    expect(elsewhere.reason).toBe('ENVIRONMENT_MISMATCH');
    expect(elsewhere.release_accepted).toBe(false);

    // Complete evidence is necessary, never sufficient: without signed
    // release-profile authority (ADR-007 not accepted) production still
    // refuses the journey, exactly as before this feature.
    expect(SIGNED_RELEASE_PROFILE_AUTHORITY).toBe(false);
    const fullGuard = new ReleaseAdmissionGuard(
      reflectorFor(JOURNEY),
      readerOf(complete(all)),
    );
    expect(fullGuard.evaluateJourneyCompletion(JOURNEY).release_accepted).toBe(
      true,
    );
    expect(() => fullGuard.canActivate(context)).toThrow(
      ServiceUnavailableException,
    );
    expect(
      releaseEvidenceDecision(JOURNEY, complete(all), environment),
    ).toMatchObject({
      serve: false,
      reason: 'SIGNED_PROFILE_AUTHORITY_ABSENT',
      release_accepted: true,
    });

    // FR-004: the attendance portal exception is withdrawn by narrowing
    // receipt unless a 50-learner commit was measured on the named phone; no
    // phone is named and no measurement exists, so the rows are withdrawn.
    const rows = ['BP-ATTENDANCE-CAPTURE-001', 'BP-ATTENDANCE-COMMIT-001'];
    const withAttendance = guard.evaluateJourneyCompletion(JOURNEY, {
      ...complete(all),
      attendance: { rows, measurement: null },
    });
    expect(withAttendance.reason).toBe('ATTENDANCE_ROWS_WITHDRAWN');
    expect(withAttendance.release_accepted).toBe(false);
    expect(withAttendance.narrowing_receipt).toEqual({
      kind: 'NARROWING_RECEIPT',
      withdrawn_rows: rows,
      reason: 'REGISTER_COMMIT_NOT_PROVEN',
      measurement_digest: null,
    });
    const measured = {
      device: 'named-phone',
      network_profile: 'SLOW_4G',
      learners: 50,
      completed_end_to_end: true,
      artifact_digest: digest(7),
    };
    expect(
      attendanceNarrowingVerdict({ rows, measurement: measured }),
    ).not.toBeNull();
    expect(
      attendanceNarrowingVerdict(
        { rows, measurement: measured },
        'named-phone',
      ),
    ).toBeNull();
    expect(
      attendanceNarrowingVerdict(
        { rows, measurement: { ...measured, learners: 49 } },
        'named-phone',
      ),
    ).not.toBeNull();

    // No evidence source, or a failing one, is no evidence.
    expect(
      new ReleaseAdmissionGuard(
        reflectorFor(JOURNEY),
      ).evaluateJourneyCompletion(JOURNEY),
    ).toMatchObject({ reason: 'NO_EVIDENCE', release_accepted: false });
    const throwing = {
      snapshot: jest.fn(() => {
        throw new Error('db down');
      }),
    };
    const failing = new ReleaseAdmissionGuard(reflectorFor(JOURNEY), throwing);
    expect(failing.evaluateJourneyCompletion(JOURNEY).reason).toBe(
      'NO_EVIDENCE',
    );
    expect(() => failing.canActivate(context)).toThrow(
      ServiceUnavailableException,
    );
  });
});

// Feature 51 D4 anchor: the inventory and the release-admission boundary agree.
describe('BPB-API-AUTHORITY journey', () => {
  const originalEnvironment = { ...process.env };
  afterEach(() => {
    process.env = { ...originalEnvironment };
  });

  it('BP-BLUEPRINT-0380-AC-001 a route present in the inventory but not admitted stays denied and is never reported as available', () => {
    const digest = 'sha256:artifact-under-test';
    const document: ApiAuthorityOpenApiDocument = {
      paths: {
        '/v1/fixture/present': {
          get: {
            operationId: 'FixturePresent_get',
            responses: { '200': { description: 'ok' } },
          },
        },
        '/v1/fixture/admitted': {
          get: {
            operationId: 'FixtureAdmitted_get',
            responses: { '200': { description: 'ok' } },
          },
        },
      },
    };
    const evidence = {
      artifact_digest: digest,
      behavior: [
        {
          operation_key: 'GET /v1/fixture/present',
          passed: true,
          artifact_digest: digest,
        },
      ],
      release: [
        {
          operation_key: 'GET /v1/fixture/present',
          chain_complete: true,
          artifact_digest: digest,
        },
      ],
      handler_contract_violations: [],
    };
    const decision = {
      payload: {
        decision_id: 'fixture-decision',
        artifact_digest: digest,
        admitted_operation_keys: ['GET /v1/fixture/admitted'],
        denied_operation_keys: [],
      },
      signature: 'fixture-signature',
    };

    // ADR-007 is not accepted: with the default verifier nothing is admitted,
    // even a route that is schema-present with current evidence.
    const unsigned = buildApiAuthorityInventoryReport({
      document,
      evidence,
      controllerRouteKeys: null,
      decision,
    });
    const present = unsigned.entries.find(
      (e) => e.operation_key === 'GET /v1/fixture/present',
    );
    expect(present?.schema_present.current).toBe(true);
    expect(present?.admission).toBe('DENIED_NO_SIGNED_DECISION');
    expect(
      unsigned.entries.every(
        (e) => e.admission !== 'ADMITTED_BY_SIGNED_RELEASE_DECISION',
      ),
    ).toBe(true);

    // Even under an injected verifier, a route absent from the decision is denied.
    const signed = buildApiAuthorityInventoryReport({
      document,
      evidence,
      controllerRouteKeys: null,
      decision,
      verifier: () => true,
    });
    const admissions = Object.fromEntries(
      signed.entries.map((e) => [e.operation_key, e.admission]),
    );
    expect(admissions['GET /v1/fixture/present']).toBe(
      'DENIED_NOT_IN_RELEASE_DECISION',
    );
    expect(admissions['GET /v1/fixture/admitted']).toBe(
      'ADMITTED_BY_SIGNED_RELEASE_DECISION',
    );
    // No field of the report reads as "available", "works" or "released".
    expect(JSON.stringify(signed)).not.toMatch(
      /"(available|works|released|approved)"\s*:/i,
    );

    // At runtime the release-admission boundary denies the unmarked route too.
    process.env.NODE_ENV = 'production';
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(undefined),
    } as unknown as Reflector;
    const context = {
      getHandler: () => function presentRoute() {},
      getClass: () => class FixtureController {},
    } as unknown as ExecutionContext;
    expect(() =>
      new ReleaseAdmissionGuard(reflector).canActivate(context),
    ).toThrow(ServiceUnavailableException);
  });
});

describe('Release-profile admission at the external-effect boundary (BPB-API-REPLAY FR-006 / FR-007)', () => {
  it('BPB-API-REPLAY journey BP-BLUEPRINT-0391-FRESH002-AC-002 a profile disabled after authorization denies the new effect but admits narrow reconciliation', async () => {
    const h = effectHarness();
    const effectId = await h.service.reserve(
      h.prisma as never,
      h.scope,
      h.intent,
    );
    // Authorized at request time; the exact profile is disabled before the
    // external-effect boundary.
    h.profile.isOperationEnabled.mockResolvedValue(false);

    const denied = await h.service
      .initiate(h.scope, effectId)
      .catch((e: unknown) => e);
    expect((denied as DomainException).code).toBe(
      ErrorCode.IDEMPOTENCY_EFFECT_DENIED,
    );
    expect(h.profile.isOperationEnabled).toHaveBeenCalledWith(
      h.intent.catalogueOperationId,
    );
    expect(h.provider.initiate).not.toHaveBeenCalled();
    expect(h.effects).toHaveLength(1);
    expect(h.effects[0].state).toBe('RESERVED');

    // Narrow, authenticated reconciliation of the already-reserved intent is
    // still admitted and never starts a replacement.
    await expect(h.service.reconcile(h.scope, effectId, true)).resolves.toEqual(
      { state: 'RESERVED' },
    );
    const refused = await h.service
      .reconcile(h.scope, effectId, false)
      .catch((e: unknown) => e);
    expect((refused as DomainException).code).toBe(
      ErrorCode.IDEMPOTENCY_RECONCILIATION_DENIED,
    );
    expect(h.provider.initiate).not.toHaveBeenCalled();
  });

  it('the default module binding admits no operation until a signed release profile exists (ADR-007 Proposed)', async () => {
    await expect(
      new NoSignedReleaseProfile().isOperationEnabled(),
    ).resolves.toBe(false);
  });
});

describe('ReleaseAdmissionGuard', () => {
  const original = process.env.NODE_ENV;
  afterEach(() => {
    process.env.NODE_ENV = original;
  });

  it('BP-BLUEPRINT-0464-AC-001 keeps an operation known only from a happy-path declaration unreachable', () => {
    // A happy-path declaration naming an unapproved actor and threshold is refused...
    const refused = evaluateWorkflowOutcomeAdmission(
      {
        declaration_id: 'happy-path',
        owning_requirement_id: null,
        actors: ['registrar'],
        thresholds: ['80_percent'],
        providers: [],
        sanctions: [],
        schedules: [],
      },
      WORKFLOW_APPROVED_ATOMIC_ROWS,
    );
    for (const releaseRestrictedRuntime of [true, false]) {
      expect(
        decideWorkflowOutcomeReachability({
          admission: refused,
          releaseRestrictedRuntime,
        }),
      ).toEqual({ reachable: false, reason: 'declaration_refused' });
    }

    // ...and a bound operation is still refused by release authority, which no
    // flag, plan string or role label can satisfy (FR-003).
    process.env.NODE_ENV = 'production';
    const reflector = new Reflector();
    const handler = function handler() {};
    class Bound {}
    Reflect.defineMetadata(
      WORKFLOW_TRANSITION_KEY,
      'attendance_policy.publish',
      handler,
    );
    const context = {
      getHandler: () => handler,
      getClass: () => Bound,
    } as unknown as ExecutionContext;
    expect(() =>
      new ReleaseAdmissionGuard(reflector).canActivate(context),
    ).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: 'RELEASE_AUTHORITY_UNAVAILABLE',
        }),
      }),
    );
    expect(releaseAuthorityUnavailable().getStatus()).toBe(503);
  });
});

// ---------------------------------------------------------------------------
// Feature 41 Test Coverage Map anchors (graph-ux-journeys D3/D4).
// ---------------------------------------------------------------------------
function ux41ProductionGuard() {
  const reflector = {
    getAllAndOverride: jest.fn((key: string) =>
      // Generic route inventory metadata is present; release authority is not.
      key === 'isPublic' ? true : undefined,
    ),
  };
  const guard = new ReleaseAdmissionGuard(reflector as unknown as Reflector);
  const context = {
    getHandler: () => function ux41Handler() {},
    getClass: () => class Ux41Controller {},
  } as unknown as ExecutionContext;
  /** A guarded route: the domain read runs only after admission. */
  const route = (domainRead: jest.Mock) => {
    if (guard.canActivate(context)) domainRead();
  };
  return { route };
}

function ux41WithProductionRuntime(body: () => void) {
  const saved = { ...process.env };
  process.env.NODE_ENV = 'production';
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
  try {
    body();
  } finally {
    process.env = saved;
  }
}

/** Code the global filter emits for an exception. */
function ux41FilteredCode(exception: unknown): {
  status: number;
  code: string;
} {
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({
      getResponse: () => ({ status }),
      getRequest: () => ({
        path: '/api/v1/x',
        url: '/api/v1/x',
        method: 'GET',
        headers: {},
      }),
    }),
  } as never;
  new HttpExceptionFilter().catch(exception, host);
  return {
    status: status.mock.calls[0][0] as number,
    code: (json.mock.calls[0][0] as { error: { code: string } }).error.code,
  };
}

const UX41_NOW = Date.UTC(2026, 10, 12, 9, 0, 0);

describe('graph-ux-journeys D3 contract', () => {
  it('BP-COMMUNITY-CAPABILITY-AC-001 Graduation or guardianship enrols nobody in a directory', () => {
    ux41WithProductionRuntime(() => {
      const directoryRead = jest.fn();
      expect(() => ux41ProductionGuard().route(directoryRead)).toThrow(
        ServiceUnavailableException,
      );
      expect(directoryRead).not.toHaveBeenCalled();
    });
    const people = [
      { personId: 'grad-1', graduated: true },
      { personId: 'guardian-1', guardianOf: ['student-1'] },
      { personId: 'family-1', communityFamilyMember: true },
    ];
    expect(
      resolveAudience(people, 'directory', [], true, UX41_NOW).personIds,
    ).toEqual([]);
    expect(
      resolveAudience('all_alumni', 'directory', [], true, UX41_NOW),
    ).toEqual({ refusal: 'implicit_audience', personIds: [] });
    expect(implicitEnrolments(['grad-1', 'guardian-1'], [], UX41_NOW)).toEqual([
      'grad-1',
      'guardian-1',
    ]);
  });

  it('BP-UX-SURFACE-AUTHORITY-AC-001 Inventory, generated types and prototypes grant no authority', () => {
    ux41WithProductionRuntime(() => {
      const domainRead = jest.fn();
      expect(() => ux41ProductionGuard().route(domainRead)).toThrow(
        expect.objectContaining({
          response: expect.objectContaining({
            code: 'RELEASE_AUTHORITY_UNAVAILABLE',
          }),
        }),
      );
      expect(domainRead).not.toHaveBeenCalled();
    });
    const input = {
      releaseState: 'ADMITTED' as const,
      published: [
        {
          operationId: 'HEALTH_VISIT',
          surfaces: ['portal' as const],
          module: 'health',
        },
      ],
      // A route row / generated SDK operation granted by label, not published.
      grantedOperations: new Set(['ROUTE_ROW_OP', 'HEALTH_VISIT', 'admin']),
      surface: 'portal' as const,
    };
    expect(decideOperation('ROUTE_ROW_OP', input).reason).toBe('not_published');
    expect(decideOperation('HEALTH_VISIT', input).reason).toBe(
      'prototype_module',
    );
    expect(decideOperation('admin', input).admitted).toBe(false);
  });

  it('BP-UX-WORKFLOW-SURFACE-AC-001 Only admitted workflows appear and prototypes stay disabled', () => {
    const input = {
      releaseState: 'ADMITTED' as const,
      published: [
        {
          operationId: 'ATTENDANCE_MARK',
          surfaces: ['portal' as const, 'native' as const],
        },
        {
          operationId: 'BOARDING_ALLOCATE',
          surfaces: ['portal' as const],
          module: 'boarding',
        },
        {
          operationId: 'FEES_PAY',
          surfaces: ['portal' as const],
          module: 'finance_payment',
        },
        { operationId: 'REPORT_EXPORT', surfaces: ['portal' as const] },
      ],
      grantedOperations: new Set([
        'ATTENDANCE_MARK',
        'BOARDING_ALLOCATE',
        'FEES_PAY',
      ]),
      surface: 'portal' as const,
    };
    expect(projectNavigation(input)).toEqual(['ATTENDANCE_MARK']);
    expect(
      unadmittedExposures(
        ['ATTENDANCE_MARK', 'BOARDING_ALLOCATE', 'REPORT_EXPORT'],
        input,
      ),
    ).toEqual(['BOARDING_ALLOCATE', 'REPORT_EXPORT']);
    expect(
      projectNavigation({ ...input, releaseState: 'AUTHORITY_UNAVAILABLE' }),
    ).toEqual([]);
  });
});

describe('graph-ux-journeys D4 behaviour', () => {
  it('BP-UX-STATE-MODEL-AC-002 Side states render distinct safe actions', () => {
    let denial: unknown;
    ux41WithProductionRuntime(() => {
      const domainRead = jest.fn();
      try {
        ux41ProductionGuard().route(domainRead);
      } catch (error) {
        denial = error;
      }
      expect(domainRead).not.toHaveBeenCalled();
    });
    const disabled = ux41FilteredCode(denial);
    const bare503 = ux41FilteredCode(new ServiceUnavailableException());
    // Same HTTP status, different codes: the client never maps by status.
    expect(disabled.status).toBe(503);
    expect(bare503.status).toBe(503);
    expect(disabled.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    expect(bare503.code).toBe('SERVICE_UNAVAILABLE');
    expect(outcomeForCode(disabled.code)).toBe('disabled');
    expect(outcomeForCode(bare503.code)).not.toBe('provider_degraded');
    expect(outcomeForCode('PROVIDER.SERVICE.DEGRADED')).toBe(
      'provider_degraded',
    );
    expect(OUTCOME_SAFE_ACTION.disabled).not.toBe(
      OUTCOME_SAFE_ACTION.provider_degraded,
    );
    // Signal `ambiguous error mapping` stays at zero.
    expect(ambiguousSideStatePairs()).toEqual([]);
  });
});
