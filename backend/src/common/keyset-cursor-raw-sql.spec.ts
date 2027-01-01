// API-PAGE-AC-002, the lists that page in raw SQL: the statement that looks the
// cursor row up carries the list's own scope, so an id outside it selects
// nothing, as an id that names no row does. The statement text is read from a
// double; nothing here runs against PostgreSQL.
import { Prisma } from '@prisma/client';
import { listModerationCases } from '../communication/moderation/comm-moderation-case-list.helper';
import { listHouseholdsForScope } from '../finance/finance-household-scope.helper';
import { listSupportTicketPage } from '../platform/platform-support-ticket-page.helper';
import {
  callerCursor,
  encodeCreatedAtCursor,
} from './keyset-pagination.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';
const CURSOR = '44444444-4444-4444-8444-444444444444';
const after = encodeCreatedAtCursor({ id: CURSOR, created_at: null });

/** A `$queryRaw` double that keeps each statement as one flat `Prisma.Sql`. */
function recorder() {
  const statements: Prisma.Sql[] = [];
  const $queryRaw = async (
    first: Prisma.Sql | TemplateStringsArray,
    ...values: unknown[]
  ) => {
    statements.push('sql' in first ? first : Prisma.sql(first, ...values));
    return [];
  };
  return { statements, prisma: { $queryRaw } as never };
}

/** The text of the statement's cursor lookup, from `start` to its sort. */
function lookup(statement: Prisma.Sql, start: string): string {
  const text = statement.sql.replace(/\s+/g, ' ');
  expect(text).toContain(start);
  return text.slice(text.indexOf(start), text.lastIndexOf('ORDER BY'));
}

describe('API-PAGE-AC-002: a raw SQL cursor lookup is scoped', () => {
  it('household: only a household wholly inside the caller schools', async () => {
    const { statements, prisma } = recorder();
    await listHouseholdsForScope(
      prisma,
      TENANT,
      { tenantWide: false, organizationIds: [SCHOOL] },
      10,
      callerCursor(CURSOR),
    );
    const found = lookup(statements[0], 'SELECT COALESCE(');
    expect(found).toContain('visible_student.organization_id IN (?::uuid)');
    expect(found).toContain('denied_student.organization_id NOT IN (?::uuid)');
  });

  it('moderation: never a case the caller is conflicted on', async () => {
    const { statements, prisma } = recorder();
    await listModerationCases(
      prisma,
      { isGranted: async () => true, schoolsGranted: async () => [SCHOOL] },
      TENANT,
      ACTOR,
      { after },
    );
    const found = lookup(statements[0], 'SELECT b.created_at, b.id');
    expect(found).toContain('b.reporter_id <> ?::uuid');
    expect(found).toContain('sender_id <> ?::uuid');
    expect(found).toContain('bp.user_id = ?::uuid');
    expect(statements[0].values.filter((v) => v === ACTOR)).toHaveLength(6);
  });

  it('support tickets: only a ticket the search itself matches', async () => {
    const { statements, prisma } = recorder();
    await listSupportTicketPage(prisma, {
      after,
      search: 'refund',
      status: 'open',
    });
    const found = lookup(statements[0], 'EXISTS (');
    expect(found).toContain('cursor_row.subject ILIKE ?');
    expect(found).toContain('cursor_tenant.name');
    // A ticket that changes status between two pages still positions them.
    expect(found).not.toContain('cursor_row.status');
  });
});
