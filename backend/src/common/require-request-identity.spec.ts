import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { requireActorId } from './require-actor-id';
import { requireTenantId } from './require-tenant-id';

describe('request identity guards', () => {
  it.each([undefined, null, ''])('refuses a missing tenant (%p)', (value) => {
    expect(() => requireTenantId(value)).toThrow(ForbiddenException);
  });

  it.each([undefined, null, ''])('refuses a missing actor (%p)', (value) => {
    expect(() => requireActorId(value)).toThrow(UnauthorizedException);
  });

  it('returns present identities unchanged', () => {
    expect(requireTenantId('t-1')).toBe('t-1');
    expect(requireActorId('u-1')).toBe('u-1');
  });
});
