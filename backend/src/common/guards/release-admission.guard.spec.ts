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
