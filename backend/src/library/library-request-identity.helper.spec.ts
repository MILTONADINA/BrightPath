import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { actorIdOf, tenantIdOf } from './library-request-identity.helper';

describe('library request identity helper', () => {
  it('returns the tenant and actor of an authenticated request', () => {
    const req = { user: { tenant_id: 't-1', sub: 'u-1' } };
    expect(tenantIdOf(req)).toBe('t-1');
    expect(actorIdOf(req)).toBe('u-1');
  });

  it.each([{}, { user: {} }, { user: { tenant_id: null, sub: null } }])(
    'refuses a request without identity with 403 / 401 (%j)',
    (req) => {
      expect(() => tenantIdOf(req)).toThrow(ForbiddenException);
      expect(() => actorIdOf(req)).toThrow(UnauthorizedException);
    },
  );
});
