import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { LmsVideoOperationGuard } from './lms-video-lessons.helper';

jest.mock('../../common/capabilities/lms-video-provider.capabilities', () => ({
  ...jest.requireActual(
    '../../common/capabilities/lms-video-provider.capabilities',
  ),
  isVideoOperationListedByReleaseProfile: jest.fn(
    (operation: string) => operation === 'schedule',
  ),
}));

describe('video operation guard with a profile that lists schedule', () => {
  const context = {
    getHandler: () => 'handler',
    getClass: () => 'class',
  } as unknown as ExecutionContext;
  const guardFor = (operation: string | undefined) =>
    new LmsVideoOperationGuard({
      getAllAndOverride: jest.fn().mockReturnValue(operation),
    } as unknown as Reflector);

  it('admits a listed operation', () => {
    expect(guardFor('schedule').canActivate(context)).toBe(true);
  });

  it('refuses an operation the profile does not list and an undeclared one', () => {
    expect(() => guardFor('record').canActivate(context)).toThrow();
    expect(() => guardFor(undefined).canActivate(context)).toThrow();
  });
});
