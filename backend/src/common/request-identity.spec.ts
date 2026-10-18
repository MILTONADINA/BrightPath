import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { requestActorId, requestTenantId } from './request-identity';
import * as studentIds from '../students/student-ids.helper';

describe('request identity accessors', () => {
  it('returns the tenant and actor of an authenticated request', () => {
    const req = { user: { tenant_id: 't-1', sub: 'u-1' } };
    expect(requestTenantId(req)).toBe('t-1');
    expect(requestActorId(req)).toBe('u-1');
  });

  it.each([{}, { user: {} }, { user: { tenant_id: null, sub: null } }])(
    'refuses a request without identity (%j)',
    (req) => {
      expect(() => requestTenantId(req)).toThrow(ForbiddenException);
      expect(() => requestActorId(req)).toThrow(UnauthorizedException);
    },
  );

  it('is the implementation re-exported by the students helper', () => {
    expect(studentIds.requestTenantId).toBe(requestTenantId);
    expect(studentIds.requestActorId).toBe(requestActorId);
  });
});
