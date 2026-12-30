import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import { Logger, type ExecutionContext } from '@nestjs/common';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  AlumniContributionCapabilityGuard,
  UseAlumniContributionGuards,
  alumniContributionPrincipalGrantKeys,
} from './alumni-contribution-capability.guard';
import {
  ALUMNI_CONTRIBUTION_CAPABILITY_GRANTS,
  alumniContributionCapabilityGranted,
  ALUMNI_CONTRIBUTION_CAPABILITY_METADATA,
  RequiresAlumniContributionCapability,
} from './alumni-contribution.capabilities';

class Controller {
  @RequiresAlumniContributionCapability('alumni.contribution.read' as never)
  declared() {}
  undeclared() {}
}
const ctx = (
  handler: () => void,
  request: unknown = { user: { sub: 'u1', roles: ['admin'] } },
): ExecutionContext =>
  ({
    getHandler: () => handler,
    getClass: () => Controller,
    switchToHttp: () => ({ getRequest: () => request }),
  }) as unknown as ExecutionContext;

describe('AlumniContributionCapabilityGuard (OWNER-GRANT-001 undecided: every request is refused)', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });
  afterEach(() => jest.restoreAllMocks());

  it('the decorator stores the named capability as route metadata', () => {
    expect(
      Reflect.getMetadata(
        ALUMNI_CONTRIBUTION_CAPABILITY_METADATA,
        Controller.prototype.declared,
      ),
    ).toBe('alumni.contribution.read');
  });
  it('no grant-key source exists, so a principal has no keys whatever the request carries', () => {
    expect(
      alumniContributionPrincipalGrantKeys({
        user: { sub: 'u1', roles: ['admin', 'owner'] },
      }),
    ).toBeUndefined();
    expect(alumniContributionPrincipalGrantKeys(null)).toBeUndefined();
  });
  it('refuses a declared capability with the registered denial, even for an admin role label', () => {
    const guard = new AlumniContributionCapabilityGuard(new Reflector());
    let thrown: unknown;
    try {
      guard.canActivate(ctx(Controller.prototype.declared));
    } catch (e) {
      thrown = e;
    }
    expect(thrown).toBeInstanceOf(DomainException);
    expect((thrown as DomainException).getResponse()).toMatchObject({
      code: ErrorCode.ALUMNI_CONTRIBUTION_CAPABILITY_DENIED,
    });
  });
  it('logs the capability name only: no principal, no record id', () => {
    const guard = new AlumniContributionCapabilityGuard(new Reflector());
    expect(() =>
      guard.canActivate(
        ctx(Controller.prototype.declared, {
          user: { sub: 'secret-user' },
          params: { id: 'rec-9' },
        }),
      ),
    ).toThrow();
    expect(warn).toHaveBeenCalledTimes(1);
    const line = String(warn.mock.calls[0][0]);
    expect(JSON.parse(line)).toEqual({
      signal: 'alumni_contribution_capability_denied',
      capability: 'alumni.contribution.read',
    });
    expect(line).not.toContain('secret-user');
    expect(line).not.toContain('rec-9');
  });
  it('a route that names no capability is refused (fail closed, never an implicit wildcard)', () => {
    const guard = new AlumniContributionCapabilityGuard(new Reflector());
    expect(() =>
      guard.canActivate(ctx(Controller.prototype.undeclared)),
    ).toThrow(DomainException);
    expect(JSON.parse(String(warn.mock.calls[0][0]))).toEqual({
      signal: 'alumni_contribution_capability_denied',
      capability: null,
    });
  });
});

describe('alumniContributionCapabilityGranted (deny by default)', () => {
  const known = Object.keys(ALUMNI_CONTRIBUTION_CAPABILITY_GRANTS);
  it('the shipped grant table is empty for every capability, so no key ever grants', () => {
    expect(known).toHaveLength(6);
    for (const cap of known) {
      expect(ALUMNI_CONTRIBUTION_CAPABILITY_GRANTS[cap as never]).toEqual([]);
      expect(
        alumniContributionCapabilityGranted(cap, ['admin', 'owner', cap, '*']),
      ).toBe(false);
      expect(alumniContributionCapabilityGranted(cap, [])).toBe(false);
      expect(alumniContributionCapabilityGranted(cap, undefined)).toBe(false);
    }
  });
  it('an unknown or wildcard capability is refused', () => {
    for (const cap of [
      'alumni.*',
      '*',
      '',
      'alumni.contribution.delete',
      'constructor',
    ]) {
      expect(alumniContributionCapabilityGranted(cap, ['anything'])).toBe(
        false,
      );
    }
  });
});

describe('UseAlumniContributionGuards', () => {
  it('stacks authentication, the role gate, then the capability guard, in that order', () => {
    @UseAlumniContributionGuards()
    class Guarded {}
    const guards = Reflect.getMetadata('__guards__', Guarded) as Array<{
      name: string;
    }>;
    expect(guards.map((g) => g.name)).toEqual([
      'SupabaseGuard',
      'RolesGuard',
      'AlumniContributionCapabilityGuard',
    ]);
  });
});
