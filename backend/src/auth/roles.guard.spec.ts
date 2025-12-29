import { Test, TestingModule } from '@nestjs/testing';
import { RolesGuard } from './roles.guard';
import { Reflector } from '@nestjs/core';
import { ExecutionContext } from '@nestjs/common';

describe('RolesGuard', () => {
  let guard: RolesGuard;
  let reflector: Reflector;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RolesGuard,
        {
          provide: Reflector,
          useValue: {
            get: jest.fn(),
            getAllAndOverride: jest.fn(),
          },
        },
      ],
    }).compile();

    guard = module.get<RolesGuard>(RolesGuard);
    reflector = module.get<Reflector>(Reflector);
  });

  it('should be defined', () => {
    expect(guard).toBeDefined();
  });

  it('should allow access when no roles are required', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);

    const context = createMockExecutionContext();
    expect(guard.canActivate(context)).toBe(true);
  });

  it('should allow access when user has required role', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['admin']);

    const context = createMockExecutionContext({ roles: ['admin'] });
    expect(guard.canActivate(context)).toBe(true);
  });

  it('should deny access when user lacks required role', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['admin']);

    const context = createMockExecutionContext({ roles: ['teacher'] });
    expect(guard.canActivate(context)).toBe(false);
  });

  it('should allow access with any matching role', () => {
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockReturnValue(['admin', 'owner']);

    const context = createMockExecutionContext({ roles: ['owner'] });
    expect(guard.canActivate(context)).toBe(true);
  });

  it('should handle multiple user roles', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(['teacher']);

    const context = createMockExecutionContext({ roles: ['admin', 'teacher'] });
    expect(guard.canActivate(context)).toBe(true);
  });
});

function createMockExecutionContext(user?: {
  roles: string[];
}): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({
        user: user || { roles: [] },
      }),
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as ExecutionContext;
}
