import { buildAuditSearchWhere } from './audit-search.service';
import { CONTROL_PLANE_AUDIT_RESOURCE_TYPES } from './audit-search.constants';
import { boundToAsOf, canonicalFilters, snapshotRequestDigest } from './audit-snapshot-query.helper';

/**
 * FR-001: tenant, school, resource, actor, time and filter predicates are all
 * inside the database where clause (before paging and counts).
 * FR-002: the operator searches control-plane facts only (LB-06-F09, O-37-1).
 */
describe('FR-001 / FR-002 audit search predicates and operator control-plane scope', () => {
  const school = { tenantId: 't-1', operator: false, schoolIds: ['school-a'] };
  const op = { tenantId: null, operator: true, schoolIds: [] };

  it('FR-001: every filter becomes a predicate next to tenant and school', () => {
    const where = buildAuditSearchWhere(school, {
      actor_id: 'u-1',
      action: 'UPDATE',
      entity_type: 'students',
      entity_id: 'e-1',
      created_from: '2026-10-01T00:00:00Z',
      created_to: '2026-11-01T00:00:00Z',
    });
    expect(where).toMatchObject({
      tenant_id: 't-1',
      school_id: 'school-a',
      user_id: 'u-1',
      action: 'UPDATE',
      resource_type: 'students',
      resource_id: 'e-1',
    });
    expect(where.created_at).toEqual({
      gte: new Date('2026-10-01T00:00:00Z'),
      lt: new Date('2026-11-01T00:00:00Z'),
    });
  });

  it('FR-001: a snapshot bound keeps every scope predicate and adds the as-of ceiling', () => {
    const asOf = new Date('2026-11-10T00:00:00Z');
    const bounded = boundToAsOf(buildAuditSearchWhere(school, {}), asOf);
    expect(bounded).toEqual({
      AND: [{ tenant_id: 't-1', school_id: 'school-a' }, { created_at: { lte: asOf } }],
    });
  });

  it('FR-001: the request digest changes with scope, so a cursor cannot cross scopes', () => {
    const filters = canonicalFilters({ action: 'UPDATE' });
    expect(snapshotRequestDigest(filters, school)).not.toBe(
      snapshotRequestDigest(filters, { ...school, schoolIds: ['school-b'] }),
    );
  });

  it('FR-002: the operator predicate is the closed control-plane allowlist, with no tenant default', () => {
    const where = buildAuditSearchWhere(op, {});
    expect(where.resource_type).toEqual({ in: [...CONTROL_PLANE_AUDIT_RESOURCE_TYPES] });
    expect(where.school_id).toBeUndefined();
  });

  it('FR-002: an operator asking for school content matches nothing (empty IN), never the content', () => {
    for (const entity of ['students', 'grades', 'medical_records', 'impersonation.start']) {
      expect(buildAuditSearchWhere(op, { entity_type: entity }).resource_type).toEqual({ in: [] });
    }
  });

  it('FR-002: the allowlist holds no school-content or support-access resource type', () => {
    for (const t of CONTROL_PLANE_AUDIT_RESOURCE_TYPES) {
      expect(t).not.toMatch(/student|grade|attendance|medical|invoice|impersonation/i);
    }
  });
});
