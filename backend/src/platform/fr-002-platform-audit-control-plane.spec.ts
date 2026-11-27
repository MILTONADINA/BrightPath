import { buildAuditLogWhere } from './platform-audit-pagination.helper';
import { CONTROL_PLANE_AUDIT_RESOURCE_TYPES } from '../audit/audit-search.constants';

/**
 * FR-002 (LB-06-F09, O-37-1): GET /platform/audit-logs/search is an operator
 * route, so it is limited to the closed control-plane allowlist inside the
 * query; school-content events are neither listed nor counted.
 */
describe('FR-002 platform audit search covers control-plane facts only', () => {
  it('FR-002: with no filter the predicate is the control-plane allowlist', () => {
    expect(buildAuditLogWhere({}).resource_type).toEqual({
      in: [...CONTROL_PLANE_AUDIT_RESOURCE_TYPES],
    });
  });

  it('FR-002: a school-content entity_type matches nothing', () => {
    for (const entity of [
      'students',
      'grades',
      'medical_records',
      'invoices',
    ]) {
      expect(buildAuditLogWhere({ entity_type: entity }).resource_type).toEqual(
        { in: [] },
      );
    }
  });

  it('FR-002: a control-plane entity_type narrows to itself', () => {
    expect(buildAuditLogWhere({ entity_type: 'Tenant' }).resource_type).toEqual(
      { in: ['Tenant'] },
    );
  });

  it('FR-002: free-text search cannot escape the allowlist', () => {
    const where = buildAuditLogWhere({ search: 'student' });
    expect(where.resource_type).toEqual({
      in: [...CONTROL_PLANE_AUDIT_RESOURCE_TYPES],
    });
    expect(where.OR).toBeDefined();
  });
});
