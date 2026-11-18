import { auditCorrelationId, auditDisclosureDenied, auditPrincipalFromRequest } from './audit-disclosure.helper';
import { ErrorCode } from '../common/errors/error-codes';

describe('audit disclosure request facts', () => {
  it('reads the principal, an array correlation id, and the opaque denial', () => {
    expect(auditPrincipalFromRequest({ user: { sub: 'actor-1' }, authorizedRoles: ['owner'] }).roles).toEqual(['owner']);
    expect(auditCorrelationId({ headers: { 'x-correlation-id': ['corr-1', 'corr-2'] } })).toBe('corr-1');
    expect(auditCorrelationId({})).toBeNull();
    expect(auditDisclosureDenied().code).toBe(ErrorCode.AUDIT_EXPORT_NOT_AUTHORIZED);
  });
});
