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
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { effectHarness } from '../api-replay/api-replay-effect.spec-helper';
import { NoSignedReleaseProfile } from '../api-replay/api-replay-effect.ports';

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
