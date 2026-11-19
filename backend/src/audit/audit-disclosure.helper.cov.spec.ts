import {
  auditCorrelationId,
  auditDisclosureDenied,
  auditPrincipalFromRequest,
} from './audit-disclosure.helper';
import { ErrorCode } from '../common/errors/error-codes';
import { UnauthorizedException } from '@nestjs/common';

describe('audit disclosure request facts', () => {
  it('reads the principal, an array correlation id, and the opaque denial', () => {
    expect(
      auditPrincipalFromRequest({
        user: { sub: 'actor-1' },
        authorizedRoles: ['owner'],
      }).roles,
    ).toEqual(['owner']);
    expect(
      auditCorrelationId({
        headers: { 'x-correlation-id': ['corr-1', 'corr-2'] },
      }),
    ).toBe('corr-1');
    expect(auditCorrelationId({})).toBeNull();
    expect(auditDisclosureDenied().code).toBe(
      ErrorCode.AUDIT_EXPORT_NOT_AUTHORIZED,
    );
  });

  it('refuses a missing actor (401) instead of coercing it to an empty principal', () => {
    expect(() => auditPrincipalFromRequest({})).toThrow(UnauthorizedException);
    expect(() => auditPrincipalFromRequest({ user: {} })).toThrow(
      UnauthorizedException,
    );
    expect(auditPrincipalFromRequest({ user: { sub: 'actor-1' } }).userId).toBe(
      'actor-1',
    );
    expect(
      auditPrincipalFromRequest({ user: { sub: 'actor-1' } }).tenantId,
    ).toBeNull();
  });
});
