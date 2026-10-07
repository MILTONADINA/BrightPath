import { ExecutionContext, ServiceUnavailableException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  ReleaseAdmissionGuard,
  isReleaseRestrictedRuntime,
} from './release-admission.guard';
import { RELEASE_AUTHORITY_PROBE_KEY } from '../decorators/release-authority-probe.decorator';
import { ReleaseEnvelopeService } from '../../release-authority/release-envelope.service';
import { PRODUCTION_RELEASE_AUTHORITY_SOURCES } from '../../release-authority/release-authority-sources';
import { ERROR_REGISTRY } from '../../release-authority/registry/error-registry';

/** INV-AUTHZ-028 / INV-AUTHZ-031 / INV-AUTHZ-032. */
describe('ReleaseAdmissionGuard (INV-AUTHZ-028, INV-AUTHZ-031, INV-AUTHZ-032)', () => {
  const originalEnvironment = { ...process.env };
  let reflector: { getAllAndOverride: jest.Mock };
  let guard: ReleaseAdmissionGuard;
  let envelope: ReleaseEnvelopeService;

  // A catalogued handler: HealthController.getDatabaseHealth.
  class HealthController {}
  const catalogued = { getDatabaseHealth() {} }.getDatabaseHealth;
  const uncatalogued = function handler() {};
  const request: Record<string, unknown> = {
    headers: {
      'x-release-profile': 'everything',
      'x-brightpath-cohort': 'first-school',
    },
    query: { profile: 'all' },
  };
  const contextFor = (
    handlerFunction: () => void,
    controller: new () => object = HealthController,
  ) =>
    ({
      getHandler: jest.fn(() => handlerFunction),
      getClass: jest.fn(() => controller),
      switchToHttp: () => ({ getRequest: () => request }),
    }) as unknown as ExecutionContext;
  const context = contextFor(catalogued);

  beforeEach(() => {
    process.env = { ...originalEnvironment };
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    delete request.releaseAdmission;
    reflector = { getAllAndOverride: jest.fn().mockReturnValue(undefined) };
    envelope = new ReleaseEnvelopeService(PRODUCTION_RELEASE_AUTHORITY_SOURCES);
    guard = new ReleaseAdmissionGuard(
      reflector as unknown as Reflector,
      envelope,
    );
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
    const precheck = jest.spyOn(envelope, 'precheck');

    expect(guard.canActivate(context)).toBe(true);
    expect(reflector.getAllAndOverride).not.toHaveBeenCalled();
    expect(precheck).not.toHaveBeenCalled();
  });

  it.each([
    ['production NODE_ENV', { NODE_ENV: 'production' }],
    ['Vercel runtime', { NODE_ENV: 'test', VERCEL: '1' }],
    ['Vercel environment', { NODE_ENV: 'test', VERCEL_ENV: 'preview' }],
  ])(
    'denies every unmarked catalogued operation synchronously in a %s',
    (_label, environment) => {
      process.env.NODE_ENV = environment.NODE_ENV;
      if ('VERCEL' in environment) process.env.VERCEL = environment.VERCEL;
      if ('VERCEL_ENV' in environment) {
        process.env.VERCEL_ENV = environment.VERCEL_ENV;
      }
      const admit = jest.spyOn(envelope, 'admitAtIngress');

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
      expect(
        envelope.precheck('HealthController', 'getDatabaseHealth'),
      ).toEqual({ admitted: false, reason: 'ACTIVATION_LOCKED' });
      // The closed lock refuses before any asynchronous or control-plane work.
      expect(admit).not.toHaveBeenCalled();
    },
  );

  it('refuses an uncatalogued handler in a restricted runtime', () => {
    process.env.NODE_ENV = 'production';
    jest.spyOn(console, 'warn').mockImplementation();

    expect(() => guard.canActivate(contextFor(uncatalogued))).toThrow(
      ServiceUnavailableException,
    );
    expect(envelope.precheck('HealthController', 'handler')).toEqual({
      admitted: false,
      reason: 'OPERATION_NOT_CATALOGUED',
    });
  });

  it('emits exactly the registered release refusal', () => {
    process.env.NODE_ENV = 'production';
    let thrown: unknown;
    try {
      guard.canActivate(context);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(ServiceUnavailableException);
    expect((thrown as ServiceUnavailableException).getStatus()).toBe(
      ERROR_REGISTRY.RELEASE_AUTHORITY_UNAVAILABLE.status,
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
      [catalogued, HealthController],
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

  describe('once the envelope can decide (stage one past the lock)', () => {
    beforeEach(() => {
      process.env.NODE_ENV = 'production';
      jest.spyOn(envelope, 'precheck').mockReturnValue(null);
    });

    it('admits and records the decision when the envelope admits', async () => {
      const decision = {
        admitted: true as const,
        operationId: 'http.HealthController.getDatabaseHealth',
        manifestDigest: `sha256:${'a'.repeat(64)}`,
        generation: 7,
      };
      const admit = jest
        .spyOn(envelope, 'admitAtIngress')
        .mockResolvedValue(decision);

      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(request.releaseAdmission).toEqual(decision);
      // Only the invoked handler identity reaches the envelope: headers,
      // query parameters and payloads cannot select a profile.
      expect(admit).toHaveBeenCalledWith(
        'HealthController',
        'getDatabaseHealth',
      );
    });

    it('refuses with the unchanged 503 when the envelope denies', async () => {
      jest.spyOn(envelope, 'admitAtIngress').mockResolvedValue({
        admitted: false,
        reason: 'NO_SELECTABLE_PROFILE',
      });

      await expect(guard.canActivate(context)).rejects.toThrow(
        ServiceUnavailableException,
      );
      expect(request.releaseAdmission).toBeUndefined();
    });
  });
});
