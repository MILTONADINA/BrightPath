import { ServiceUnavailableException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ParticipationIndicatorsController } from './participation-indicators.controller';

/**
 * FR-001 (feature 63), release 1: the participation indicator route is
 * reachable only where the global ReleaseAdmissionGuard admits product
 * traffic. ReleaseOperationDisabledGuard does not exist on this branch, so the
 * existing release gate (app.module APP_GUARD) is the fail-closed control.
 */
describe('FR-001 participation indicators release gate', () => {
  const original = { ...process.env };
  const guard = new ReleaseAdmissionGuard(new Reflector());
  const context = new ExecutionContextHost(
    [],
    ParticipationIndicatorsController,
    ParticipationIndicatorsController.prototype.readIndicators,
  );

  afterEach(() => {
    process.env = { ...original };
  });

  it('refuses the indicator route in a Vercel production runtime with no data', () => {
    process.env.NODE_ENV = 'production';
    process.env.VERCEL = '1';
    let thrown: unknown;
    try {
      guard.canActivate(context);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(ServiceUnavailableException);
    expect((thrown as ServiceUnavailableException).getResponse()).toMatchObject(
      { code: 'RELEASE_AUTHORITY_UNAVAILABLE' },
    );
  });

  it('refuses the indicator route when NODE_ENV is unset (fail closed)', () => {
    delete process.env.NODE_ENV;
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    expect(() => guard.canActivate(context)).toThrow(
      ServiceUnavailableException,
    );
  });

  it('admits the indicator route only in an explicit development runtime', () => {
    process.env.NODE_ENV = 'development';
    delete process.env.VERCEL;
    delete process.env.VERCEL_ENV;
    expect(guard.canActivate(context)).toBe(true);
  });
});
