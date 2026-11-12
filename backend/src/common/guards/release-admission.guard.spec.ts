import { ExecutionContext, ServiceUnavailableException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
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
    expect(reflector.getAllAndOverride).not.toHaveBeenCalled();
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
