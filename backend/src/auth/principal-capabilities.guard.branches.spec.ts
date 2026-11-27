import { ForbiddenException } from '@nestjs/common';
import {
  PrincipalCapabilityGuard,
  principalActorOf,
} from './principal-capabilities.guard';
import { DomainException } from '../common/errors/domain.exception';
import * as policy from '../common/graph-principal-capabilities-policy-helper';
import * as reauth from './session-reauth-proof.helper';
import * as grantStore from './principal-grant.store';

jest.mock('../common/capabilities/principal-capabilities.capabilities', () => ({
  PRINCIPAL_OPERATION_KEY: 'principal-op',
  PRINCIPAL_OPERATION_METADATA: {
    'op.self': {},
    'op.body': {},
    'op.query': {},
    'op.off': {},
  },
  PRINCIPAL_DISABLED_OPERATIONS: new Set(['op.off']),
}));
jest.mock('../common/graph-principal-capabilities-policy-helper', () => ({
  evaluatePrincipalAuthority: jest.fn(),
}));
jest.mock('./session-reauth-proof.helper', () => ({
  findRecentSessionReauthProof: jest.fn(),
}));
jest.mock('./principal-grant.store', () => ({
  createPrismaGrantStore: jest.fn(),
}));

function ctx(req: object) {
  return {
    getHandler: () => 'h',
    getClass: () => 'c',
    switchToHttp: () => ({ getRequest: () => req }),
  } as never;
}

describe('PrincipalCapabilityGuard branches', () => {
  const reflector = { getAllAndOverride: jest.fn() };
  const guard = new PrincipalCapabilityGuard(
    reflector as never,
    'prisma' as never,
  );
  const evaluate = policy.evaluatePrincipalAuthority as jest.Mock;
  const proof = reauth.findRecentSessionReauthProof as jest.Mock;
  const user = { tenant_id: 't1', sub: 'p1' };

  beforeEach(() => {
    jest.resetAllMocks();
    (grantStore.createPrismaGrantStore as jest.Mock).mockReturnValue('store');
    (policy.evaluatePrincipalAuthority as jest.Mock).mockResolvedValue({
      allowed: true,
    });
  });

  it('denies a handler without registered operation metadata', async () => {
    reflector.getAllAndOverride.mockReturnValue(undefined);
    await expect(guard.canActivate(ctx({ user }))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    reflector.getAllAndOverride.mockReturnValue({
      operationId: 'op.unknown',
      scope: 'self',
    });
    await expect(guard.canActivate(ctx({ user }))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('answers the disabled-operation response before reading the request', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      operationId: 'op.off',
      scope: 'self',
    });
    await expect(guard.canActivate(ctx({ user }))).rejects.toBeInstanceOf(
      DomainException,
    );
  });

  it('denies a caller without tenant or subject', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      operationId: 'op.self',
      scope: 'self',
    });
    await expect(
      guard.canActivate(ctx({ user: { sub: 'p1' } })),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      guard.canActivate(ctx({ user: { tenant_id: 't1' } })),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(guard.canActivate(ctx({}))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('attaches the actor and allows self scope without evaluating grants', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      operationId: 'op.self',
      scope: 'self',
    });
    proof.mockResolvedValue({ id: 'proof' });
    const req: Record<string, unknown> = {
      user: { ...user, sessionId: 's1', actorSub: 'admin' },
    };
    await expect(guard.canActivate(ctx(req))).resolves.toBe(true);
    expect(proof).toHaveBeenCalledWith('prisma', {
      tenantId: 't1',
      userId: 'p1',
      sessionId: 's1',
    });
    expect(req.principalActor).toEqual({
      tenantId: 't1',
      principalId: 'p1',
      impersonated: true,
      mfaVerified: true,
    });
    expect(evaluate).not.toHaveBeenCalled();
  });

  it('marks the actor as not step-up verified when no session proof exists', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      operationId: 'op.self',
      scope: 'service',
    });
    const req: Record<string, unknown> = { user };
    await guard.canActivate(ctx(req));
    expect(proof).not.toHaveBeenCalled();
    expect(req.principalActor).toMatchObject({
      impersonated: false,
      mfaVerified: false,
    });
  });

  it('evaluates grants for the school named in the body or query', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      operationId: 'op.body',
      scope: 'body',
    });
    await guard.canActivate(ctx({ user, body: { organization_id: 'o1' } }));
    expect(evaluate.mock.calls[0][0]).toBe('store');
    expect(evaluate.mock.calls[0][1]).toMatchObject({
      tenantId: 't1',
      principalId: 'p1',
      organizationId: 'o1',
      operationId: 'op.body',
      context: { path: 'request', mfaVerified: false },
    });
    reflector.getAllAndOverride.mockReturnValue({
      operationId: 'op.query',
      scope: 'query',
    });
    await guard.canActivate(ctx({ user, query: { organization_id: 42 } }));
    expect(evaluate.mock.calls[1][1].organizationId).toBeNull();
  });

  it('denies when the policy refuses', async () => {
    reflector.getAllAndOverride.mockReturnValue({
      operationId: 'op.body',
      scope: 'body',
    });
    evaluate.mockResolvedValue({ allowed: false, reason: 'NO_GRANT' });
    await expect(
      guard.canActivate(ctx({ user, body: {} })),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('principalActorOf requires the guard to have run', () => {
    expect(() => principalActorOf({} as never)).toThrow(ForbiddenException);
    const actor = {
      tenantId: 't',
      principalId: 'p',
      impersonated: false,
      mfaVerified: false,
    };
    expect(principalActorOf({ principalActor: actor } as never)).toBe(actor);
  });
});
