import { UnauthorizedException } from '@nestjs/common';
import {
  AuthenticatedRequest,
  AuthUser,
} from '../auth/authenticated-request.interface';
import {
  requireAssignmentPrincipal,
  requireAssignmentUserId,
} from './assignment-request-principal';

const req = (user?: Partial<AuthUser>): AuthenticatedRequest =>
  ({ user }) as AuthenticatedRequest;

describe('assignment request principal (fail closed)', () => {
  it('returns the JWT tenant and subject', () => {
    expect(
      requireAssignmentPrincipal(req({ sub: 'u1', tenant_id: 't1' })),
    ).toEqual({ tenantId: 't1', userId: 'u1' });
    expect(requireAssignmentUserId(req({ sub: 'u1' }))).toBe('u1');
  });

  it.each([
    ['no user', undefined],
    ['empty tenant', { sub: 'u1', tenant_id: '' }],
    ['missing tenant', { sub: 'u1' }],
    ['empty subject', { sub: '', tenant_id: 't1' }],
  ])('requireAssignmentPrincipal rejects %s', (_n, user) => {
    expect(() => requireAssignmentPrincipal(req(user))).toThrow(
      UnauthorizedException,
    );
  });

  it.each([
    ['no user', undefined],
    ['empty subject', { sub: '' }],
  ])('requireAssignmentUserId rejects %s', (_n, user) => {
    expect(() => requireAssignmentUserId(req(user))).toThrow(
      UnauthorizedException,
    );
  });
});
