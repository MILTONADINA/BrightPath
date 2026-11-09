import type { Prisma } from '@prisma/client';
import { buildAuditSearchWhere } from './audit-search.service';
import { AuditSearchQueryDto } from './dto/audit-search-query.dto';

/**
 * Repro for convergence module "audit", finding audit-search.service.ts:95
 * (cycle 2, detector NEW-CLAUSE, medium). A school administrator's search
 * filters audit_logs.school_id (a schools.id, schema.prisma:929) against
 * caller.organizationIds. Those are organization ids: roles.guard.ts:376 builds
 * them from organization ids and roles.guard.ts:391 adds school.organization_id,
 * which is a different column and value (schema.prisma:4183). A row written for
 * the caller's own school (school-1, organization org-1) does not match.
 */

type Row = {
  id: string;
  tenant_id: string;
  school_id: string | null;
  resource_type: string;
};

// Fixture filter that applies the real where clause fields used by the search.
function matches(row: Row, where: Prisma.audit_logsWhereInput): boolean {
  if (where.tenant_id !== undefined && where.tenant_id !== row.tenant_id) {
    return false;
  }
  if (typeof where.school_id === 'string' && where.school_id !== row.school_id) {
    return false;
  }
  const rt = where.resource_type;
  if (typeof rt === 'string' && rt !== row.resource_type) return false;
  if (rt && typeof rt === 'object' && rt.in && !rt.in.includes(row.resource_type)) {
    return false;
  }
  return true;
}

describe('REPRO audit-search.service.ts:95 - school administrator search uses organization ids for school_id', () => {
  it('returns a school-1 row to the school administrator of school-1 (organization org-1)', () => {
    // schools fixture: { id: 'school-1', organization_id: 'org-1', tenant_id: 't1' }
    const caller = {
      tenantId: 't1',
      operator: false,
      organizationIds: ['org-1'],
    };
    const rows: Row[] = [
      {
        id: 'audit-1',
        tenant_id: 't1',
        school_id: 'school-1',
        resource_type: 'Enrollment',
      },
    ];

    const where = buildAuditSearchWhere(caller, new AuditSearchQueryDto());
    const visible = rows.filter((row) => matches(row, where)).map((r) => r.id);

    expect(visible).toEqual(['audit-1']);
  });
});
