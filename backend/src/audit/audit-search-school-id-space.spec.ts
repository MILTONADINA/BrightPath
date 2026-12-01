import type { Prisma } from '@prisma/client';
import { Test } from '@nestjs/testing';
import { AuditSearchService } from './audit-search.service';
import { AuditSearchQueryDto } from './dto/audit-search-query.dto';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from './audit.service';

/**
 * Regression for audit-search.service.ts:95 (medium, school scope).
 * A school administrator's search filters audit_logs.school_id (a schools.id,
 * schema.prisma:929). The caller's role rows carry organization ids (roles.guard
 * adds school.organization_id, schema.prisma:4183). AuditSearchService must map
 * organization -> school before it builds the where clause, or the school's own
 * rows are invisible to its administrator.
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
  if (
    typeof where.school_id === 'string' &&
    where.school_id !== row.school_id
  ) {
    return false;
  }
  const rt = where.resource_type;
  if (typeof rt === 'string' && rt !== row.resource_type) return false;
  if (
    rt &&
    typeof rt === 'object' &&
    Array.isArray(rt.in) &&
    !rt.in.includes(row.resource_type)
  ) {
    return false;
  }
  return true;
}

describe('audit-search.service.ts:95 - school administrator search maps organization ids to school ids', () => {
  it('returns a school-1 row to the school administrator of school-1 (organization org-1)', async () => {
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
    const findManyAudit = jest.fn().mockResolvedValue([]);
    const countAudit = jest.fn().mockResolvedValue(0);
    const findManySchools = jest.fn().mockResolvedValue([{ id: 'school-1' }]);
    const module = await Test.createTestingModule({
      providers: [
        AuditSearchService,
        { provide: AuditService, useValue: { logAwait: jest.fn() } },
        {
          provide: PrismaService,
          useValue: {
            schools: { findMany: findManySchools },
            audit_logs: {
              findMany: findManyAudit,
              count: countAudit,
            },
            $queryRaw: jest.fn().mockResolvedValue([]),
          },
        },
      ],
    }).compile();
    const service = module.get(AuditSearchService);

    await service.search(caller, new AuditSearchQueryDto());
    // The count runs over the same where as the keyset page SQL.
    const where = countAudit.mock.calls[0][0]
      .where as Prisma.audit_logsWhereInput;
    const visible = rows.filter((row) => matches(row, where)).map((r) => r.id);

    expect(findManySchools).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 't1', organization_id: { in: ['org-1'] } },
      }),
    );
    expect(visible).toEqual(['audit-1']);
  });
});
