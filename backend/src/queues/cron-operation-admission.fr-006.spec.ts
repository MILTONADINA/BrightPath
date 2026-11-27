import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import {
  CRON_OPERATION_KEY,
  CronOperationAdmissionGuard,
  isCronOperationAdmitted,
} from '../common/guards/cron-operation-admission.guard';
import { DomainException } from '../common/errors/domain.exception';

describe('FR-006 cron triggers are bounded and profile-admitted', () => {
  const prod = { NODE_ENV: 'production' };

  it('FR-006 the restricted profile admits only the list-A drain trigger', () => {
    expect(isCronOperationAdmitted('job-drain', prod)).toBe(true);
    for (const denied of [
      'payment-cleanup',
      'subscription-lifecycle',
      'file-purge',
      'event-feed-retention',
      'job-schedule-tick',
      'job-retention-purge',
    ]) {
      expect(isCronOperationAdmitted(denied, prod)).toBe(false);
    }
  });

  it('FR-006 an undeclared or uncatalogued operation is refused in every runtime', () => {
    expect(isCronOperationAdmitted(undefined, {})).toBe(false);
    expect(isCronOperationAdmitted('anything', {})).toBe(false);
  });

  it('FR-006 the guard answers RELEASE.OPERATION.DISABLED before any claim', () => {
    const reflector = new Reflector();
    const guard = new CronOperationAdmissionGuard(reflector);
    const handler = () => undefined;
    Reflect.defineMetadata(CRON_OPERATION_KEY, undefined, handler);
    const ctx = {
      getHandler: () => handler,
      getClass: () => class {},
    } as unknown as ExecutionContext;
    let caught: unknown;
    try {
      guard.canActivate(ctx);
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(DomainException);
    expect((caught as DomainException).code).toBe('RELEASE.OPERATION.DISABLED');
    expect((caught as DomainException).getStatus()).toBe(404);
  });
});
