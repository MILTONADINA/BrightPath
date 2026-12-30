import { CurrentUser } from './current-user.decorator';
import { ROUTE_ARGS_METADATA } from '@nestjs/common/constants';
import { ExecutionContext } from '@nestjs/common';

// Helper to extract the factory function from a createParamDecorator
function getParamDecoratorFactory(decorator: Function) {
  class Test {
    test(@decorator() _value: unknown) {}
  }
  const args = Reflect.getMetadata(ROUTE_ARGS_METADATA, Test, 'test');
  return args[Object.keys(args)[0]].factory;
}

describe('CurrentUser decorator', () => {
  it('should be defined as a function', () => {
    expect(CurrentUser).toBeDefined();
    expect(typeof CurrentUser).toBe('function');
  });

  it('should create a parameter decorator', () => {
    // Applying it registers exactly one custom route-argument factory.
    class Probe {
      handler(@CurrentUser() _user: unknown) {}
    }
    const args = Reflect.getMetadata(ROUTE_ARGS_METADATA, Probe, 'handler');
    expect(Object.keys(args)).toHaveLength(1);
    expect(args[Object.keys(args)[0]]).toEqual(
      expect.objectContaining({ index: 0, factory: expect.any(Function) }),
    );
  });

  it('should extract user from HTTP request (lines 9-10)', () => {
    const factory = getParamDecoratorFactory(CurrentUser);
    const mockUser = {
      sub: 'user-1',
      email: 'test@test.com',
      tenant_id: 'tenant-1',
    };
    const mockCtx = {
      switchToHttp: () => ({
        getRequest: () => ({ user: mockUser }),
      }),
    } as unknown as ExecutionContext;

    const result = factory(undefined, mockCtx);
    expect(result).toEqual(mockUser);
  });

  it('should return undefined when no user on request (lines 9-10)', () => {
    const factory = getParamDecoratorFactory(CurrentUser);
    const mockCtx = {
      switchToHttp: () => ({
        getRequest: () => ({}),
      }),
    } as unknown as ExecutionContext;

    const result = factory(undefined, mockCtx);
    expect(result).toBeUndefined();
  });
});
