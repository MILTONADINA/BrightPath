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
import { buildApiAuthorityInventoryReport } from '../api-inventory/api-authority-inventory.report';
import type { ApiAuthorityOpenApiDocument } from '../api-inventory/api-authority-inventory.types';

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
        { operation_key: 'GET /v1/fixture/present', passed: true, artifact_digest: digest },
      ],
      release: [
        { operation_key: 'GET /v1/fixture/present', chain_complete: true, artifact_digest: digest },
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
      unsigned.entries.every((e) => e.admission !== 'ADMITTED_BY_SIGNED_RELEASE_DECISION'),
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
    expect(admissions['GET /v1/fixture/present']).toBe('DENIED_NOT_IN_RELEASE_DECISION');
    expect(admissions['GET /v1/fixture/admitted']).toBe('ADMITTED_BY_SIGNED_RELEASE_DECISION');
    // No field of the report reads as "available", "works" or "released".
    expect(JSON.stringify(signed)).not.toMatch(/"(available|works|released|approved)"\s*:/i);

    // At runtime the release-admission boundary denies the unmarked route too.
    process.env.NODE_ENV = 'production';
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(undefined),
    } as unknown as Reflector;
    const context = {
      getHandler: () => function presentRoute() {},
      getClass: () => class FixtureController {},
    } as unknown as ExecutionContext;
    expect(() => new ReleaseAdmissionGuard(reflector).canActivate(context)).toThrow(
      ServiceUnavailableException,
    );
  });
});
