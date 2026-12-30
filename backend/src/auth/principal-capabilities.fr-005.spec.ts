import { ForbiddenException } from '@nestjs/common';
import { type PrincipalOperationMetadata } from '../common/capabilities/principal-capabilities.capabilities';
import { decideAuthority } from '../common/graph-principal-capabilities-policy-helper';
import { PrincipalCapabilityGuard } from './principal-capabilities.guard';
import {
  ADMIN,
  NOW,
  OTHER,
  SCHOOL_A,
  T1,
  grant,
} from './principal-capabilities.spec-helper';

const OP = 'test.fixture.conditions';
const FULL: PrincipalOperationMetadata = {
  operationId: OP,
  scope: 'SCHOOL',
  relationship: 'REQUIRED',
  purpose: 'REQUIRED',
  time: 'GRANT_WINDOW',
  mfa: 'REQUIRED',
  duty: 'DISTINCT_PRINCIPAL',
  delegable: false,
  paths: ['request'],
};
const ctx = {
  path: 'request' as const,
  purpose: 'teaching',
  mfaVerified: true,
  relationshipVerified: true,
  counterpartPrincipalId: OTHER,
};
const q = (context = ctx) => ({
  tenantId: T1,
  principalId: ADMIN,
  organizationId: SCHOOL_A,
  operationId: OP,
  at: NOW,
  context,
});

/** FR-005: missing operation metadata or any removed condition fails closed, never to rank or tenant-only access. */
describe('FR-005 missing authorization metadata fails closed', () => {
  const live = [grant({ operations: [OP] })];

  it('the fully declared operation allows the satisfied request (authorized fixture)', () => {
    expect(decideAuthority(live, q(), { [OP]: FULL }).allowed).toBe(true);
  });

  it('an operation absent from the registry denies', () => {
    expect(decideAuthority(live, q(), {})).toEqual(
      expect.objectContaining({ allowed: false, reason: 'METADATA_MISSING' }),
    );
  });

  it.each([
    'relationship',
    'purpose',
    'time',
    'mfa',
    'duty',
    'scope',
    'paths',
    'delegable',
  ])('removing the %s condition denies', (key) => {
    const broken = { ...FULL } as Record<string, unknown>;
    delete broken[key];
    expect(
      decideAuthority(live, q(), {
        [OP]: broken as unknown as PrincipalOperationMetadata,
      }),
    ).toEqual(
      expect.objectContaining({
        allowed: false,
        reason: 'METADATA_INCOMPLETE',
      }),
    );
  });

  it.each([
    [
      'relationship',
      { ...ctx, relationshipVerified: false },
      'RELATIONSHIP_REQUIRED',
    ],
    ['purpose', { ...ctx, purpose: null }, 'PURPOSE_REQUIRED'],
    ['mfa', { ...ctx, mfaVerified: false }, 'MFA_REQUIRED'],
    ['duty', { ...ctx, counterpartPrincipalId: ADMIN }, 'DUTY_CONFLICT'],
  ])('an unmet %s condition denies', (_name, context, reason) => {
    expect(decideAuthority(live, q(context), { [OP]: FULL })).toEqual(
      expect.objectContaining({ allowed: false, reason }),
    );
  });

  it('a route without operation metadata is refused by the guard', async () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(undefined),
    };
    const guard = new PrincipalCapabilityGuard(reflector as never, {} as never);
    const context = {
      getHandler: () => null,
      getClass: () => null,
      switchToHttp: () => ({
        getRequest: () => ({ user: { sub: ADMIN, tenant_id: T1 } }),
      }),
    };
    await expect(guard.canActivate(context as never)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
