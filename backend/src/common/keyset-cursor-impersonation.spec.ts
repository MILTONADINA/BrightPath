// API-PAGE-AC-002, the impersonation log list: the cursor row is looked up in
// the list's own target scope. The statement text is read from a double;
// nothing here runs against PostgreSQL.
import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ImpersonationAuditService } from '../auth/impersonation-audit.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const CURSOR = '44444444-4444-4444-8444-444444444444';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

/** A `$queryRaw` double; `inScope` is what a lone marker lookup finds. */
function recorder(inScope: boolean) {
  const statements: Prisma.Sql[] = [];
  const $queryRaw = async (statement: Prisma.Sql) => {
    statements.push(statement);
    const lone = /^\s*SELECT marker\./.test(statement.sql);
    return lone && inScope ? [{ id: CURSOR }] : [];
  };
  return { statements, prisma: { $queryRaw } as never };
}

/** Every marker lookup in the statements, from its FROM to its end. */
function markerLookups(statements: Prisma.Sql[]): string[] {
  return statements
    .map((s) => s.sql.replace(/\s+/g, ' '))
    .filter((text) => text.includes('FROM impersonation_logs marker'))
    .map((text) => {
      const tail = text.slice(text.indexOf('FROM impersonation_logs marker'));
      const end = tail.indexOf('ORDER BY');
      return end < 0 ? tail : tail.slice(0, end);
    });
}

const page = (prisma: never, cursor?: string) =>
  new ImpersonationAuditService(prisma).fetchLogs(TENANT, { cursor }, SCOPE);

describe('API-PAGE-AC-002: the impersonation log cursor', () => {
  it('is looked up inside the caller target scope', async () => {
    const { statements, prisma } = recorder(true);
    await page(prisma, CURSOR);

    const lookups = markerLookups(statements);
    expect(lookups.length).toBeGreaterThan(0);
    for (const found of lookups) {
      expect(found).toContain('JOIN profiles target');
      expect(found).toContain('target.id = marker.target_user_id');
      expect(found).toContain('target.tenant_id = marker.tenant_id');
      expect(found).toContain(
        'COALESCE(target.organization_id, target.school_id) IN (?)',
      );
    }
  });

  it('outside that scope, or naming no row, is a 400 and lists nothing', async () => {
    const { statements, prisma } = recorder(false);
    await expect(page(prisma, CURSOR)).rejects.toThrow(
      new BadRequestException('Invalid pagination cursor'),
    );
    expect(statements).toHaveLength(1);
    // Control: a first page runs no cursor lookup.
    await expect(page(prisma)).resolves.toMatchObject({ items: [] });
    expect(statements).toHaveLength(3);
  });
});
