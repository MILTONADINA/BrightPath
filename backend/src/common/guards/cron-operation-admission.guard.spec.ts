import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import { type ExecutionContext } from '@nestjs/common';
import {
  CRON_OPERATION_KEY,
  CRON_OPERATIONS,
  CronOperation,
  CronOperationAdmissionGuard,
  isCronOperationAdmitted,
  RESTRICTED_PROFILE_CRON_OPERATIONS,
} from './cron-operation-admission.guard';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';

const RESTRICTED = { NODE_ENV: 'production' };
const DEV = { NODE_ENV: 'development' };

describe('isCronOperationAdmitted', () => {
  it('admits only the list-A trigger in a restricted runtime', () => {
    for (const op of CRON_OPERATIONS) {
      expect(isCronOperationAdmitted(op, RESTRICTED)).toBe(
        (RESTRICTED_PROFILE_CRON_OPERATIONS as readonly string[]).includes(op),
      );
    }
    expect(isCronOperationAdmitted('job-drain', RESTRICTED)).toBe(true);
    expect(isCronOperationAdmitted('payment-cleanup', RESTRICTED)).toBe(false);
  });
  it('treats VERCEL and an absent NODE_ENV as restricted', () => {
    expect(
      isCronOperationAdmitted('file-purge', { NODE_ENV: 'test', VERCEL: '1' }),
    ).toBe(false);
    expect(
      isCronOperationAdmitted('file-purge', {
        NODE_ENV: 'test',
        VERCEL_ENV: 'preview',
      }),
    ).toBe(false);
    expect(isCronOperationAdmitted('file-purge', {})).toBe(false);
  });
  it('admits every catalogued operation in an explicit development runtime', () => {
    expect(Array.from(CRON_OPERATIONS).length).toBeGreaterThan(0);
    for (const op of CRON_OPERATIONS)
      expect(isCronOperationAdmitted(op, DEV)).toBe(true);
  });
  it('refuses undeclared and unknown operations everywhere', () => {
    for (const env of [DEV, RESTRICTED]) {
      expect(isCronOperationAdmitted(undefined, env)).toBe(false);
      expect(isCronOperationAdmitted('', env)).toBe(false);
      expect(isCronOperationAdmitted('rm-rf', env)).toBe(false);
      expect(isCronOperationAdmitted('*', env)).toBe(false);
    }
  });
  it('reads process.env by default', () => {
    const saved = { ...process.env };
    try {
      process.env.NODE_ENV = 'production';
      expect(isCronOperationAdmitted('file-purge')).toBe(false);
      expect(isCronOperationAdmitted('job-drain')).toBe(true);
    } finally {
      process.env = saved;
    }
  });
});

describe('CronOperationAdmissionGuard', () => {
  class Controller {
    @CronOperation('job-drain') drain() {}
    @CronOperation('file-purge') purge() {}
    undeclared() {}
  }
  const ctx = (handler: () => void): ExecutionContext =>
    ({
      getHandler: () => handler,
      getClass: () => Controller,
    }) as unknown as ExecutionContext;

  let saved: NodeJS.ProcessEnv;
  beforeEach(() => {
    saved = { ...process.env };
    process.env.NODE_ENV = 'production';
  });
  afterEach(() => {
    process.env = saved;
  });

  it('stores the declared operation as metadata', () => {
    expect(
      Reflect.getMetadata(CRON_OPERATION_KEY, Controller.prototype.drain),
    ).toBe('job-drain');
  });
  it('admits the profile-admitted operation', () => {
    const guard = new CronOperationAdmissionGuard(new Reflector());
    expect(guard.canActivate(ctx(Controller.prototype.drain))).toBe(true);
  });
  it('denies an operation outside the profile with the registered disabled error', () => {
    const guard = new CronOperationAdmissionGuard(new Reflector());
    const warn = jest
      .spyOn(
        (guard as unknown as { logger: { warn: () => void } }).logger,
        'warn',
      )
      .mockImplementation();
    let thrown: unknown;
    try {
      guard.canActivate(ctx(Controller.prototype.purge));
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(DomainException);
    expect((thrown as DomainException).getResponse()).toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
    expect(warn).toHaveBeenCalledWith(
      'Cron operation denied by profile: file-purge',
    );
  });
  it('refuses a route that never declared its operation', () => {
    const guard = new CronOperationAdmissionGuard(new Reflector());
    const warn = jest
      .spyOn(
        (guard as unknown as { logger: { warn: () => void } }).logger,
        'warn',
      )
      .mockImplementation();
    expect(() =>
      guard.canActivate(ctx(Controller.prototype.undeclared)),
    ).toThrow(DomainException);
    expect(warn).toHaveBeenCalledWith(
      'Cron operation denied by profile: undeclared',
    );
  });
});
