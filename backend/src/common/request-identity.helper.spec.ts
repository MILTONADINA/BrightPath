import { ForbiddenException } from '@nestjs/common';
import {
  requireActorId,
  requireIdentity,
  requireTenantId,
} from './request-identity.helper';

describe('request identity helpers', () => {
  it('returns a present tenant and actor', () => {
    expect(requireTenantId('t1')).toBe('t1');
    expect(requireActorId('u1')).toBe('u1');
    expect(requireIdentity({ tenant_id: 't1', sub: 'u1' })).toEqual({
      tenantId: 't1',
      userId: 'u1',
    });
  });

  it.each([undefined, null, ''])('refuses a missing tenant (%p)', (value) => {
    expect(() => requireTenantId(value)).toThrow(ForbiddenException);
  });

  it.each([undefined, null, ''])('refuses a missing actor (%p)', (value) => {
    expect(() => requireActorId(value)).toThrow(ForbiddenException);
  });

  it('refuses an identity with either half missing, or no user at all', () => {
    expect(() => requireIdentity(undefined)).toThrow(ForbiddenException);
    expect(() => requireIdentity({ sub: 'u1' })).toThrow(ForbiddenException);
    expect(() => requireIdentity({ tenant_id: 't1' })).toThrow(
      ForbiddenException,
    );
  });
});
