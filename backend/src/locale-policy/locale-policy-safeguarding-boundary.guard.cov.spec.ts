import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { LocalePolicySafeguardingBoundaryGuard } from './locale-policy-safeguarding-boundary.guard';

describe('LocalePolicySafeguardingBoundaryGuard', () => {
  it('allows exactly one domain and refuses a combination', async () => {
    const reflector = {
      getAllAndOverride: jest
        .fn()
        .mockReturnValueOnce(['counselling'])
        .mockReturnValueOnce(['counselling', 'conduct']),
    };
    const guard = new LocalePolicySafeguardingBoundaryGuard(
      reflector as never,
      {} as never,
    );
    const context = {
      getHandler() {},
      getClass() {},
      switchToHttp: () => ({ getRequest: () => ({}) }),
    } as ExecutionContext;
    await expect(guard.canActivate(context)).resolves.toBe(true);
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
