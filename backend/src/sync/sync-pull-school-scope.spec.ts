import { PrismaService } from '../prisma/prisma.service';
import { pullOfflineTable, pullOfflineTombstones } from './sync-pull.util';

// FR-028: the offline-pack pull predicates the school leaf explicitly. Prisma
// runs as service_role and bypasses RLS, so the SQL itself must carry the
// organization_id predicate. These specs render the real Prisma.Sql fragments
// that reach $queryRaw and assert on the rendered text and bound parameters.

const SCHOOL_A_ID = '11111111-1111-4111-8111-111111111111';
const SCHOOL_B_ID = '22222222-2222-4222-8222-222222222222';
const TENANT_ID = '99999999-9999-4999-8999-999999999999';
const SINCE = new Date('2026-08-01T00:00:00Z');

interface Rendered {
  text: string;
  params: unknown[];
}

interface SqlFragment {
  strings: readonly string[];
  values: readonly unknown[];
}

// Prisma.Sql is type-only at runtime, so fragments are detected structurally.
function isPrismaSql(value: unknown): value is SqlFragment {
  return (
    typeof value === 'object' &&
    value !== null &&
    'strings' in value &&
    'values' in value
  );
}

function render(
  strings: readonly string[],
  values: readonly unknown[],
): Rendered {
  let text = '';
  const params: unknown[] = [];
  strings.forEach((part, i) => {
    text += part;
    if (i >= values.length) return;
    const value = values[i];
    if (isPrismaSql(value)) {
      const inner = render(value.strings, value.values);
      text += inner.text;
      params.push(...inner.params);
    } else {
      text += `$${params.length + 1}`;
      params.push(value);
    }
  });
  return { text, params };
}

function captureQueries(): {
  prisma: PrismaService;
  queries: Rendered[];
} {
  const queries: Rendered[] = [];
  const prisma = {
    $queryRaw: jest.fn(
      async (strings: TemplateStringsArray, ...values: unknown[]) => {
        queries.push(render(strings, values));
        return [];
      },
    ),
  } as unknown as PrismaService;
  return { prisma, queries };
}

const SCHOOL_A_SCOPE = { tenantWide: false, organizationIds: [SCHOOL_A_ID] };
const TENANT_WIDE_SCOPE = { tenantWide: true, organizationIds: [] };

describe('offline pull school leaf predicate (FR-028)', () => {
  it('FR-028: a pack for school A never carries school B rows (students live + since)', async () => {
    const { prisma, queries } = captureQueries();
    await pullOfflineTable(
      prisma,
      'students',
      TENANT_ID,
      SINCE,
      SCHOOL_A_SCOPE,
    );
    const [query] = queries;
    expect(query.text).toContain('organization_id = ANY(');
    expect(query.params).toContainEqual([SCHOOL_A_ID]);
    expect(query.params).not.toContainEqual([SCHOOL_B_ID]);
    expect(JSON.stringify(query.params)).not.toContain(SCHOOL_B_ID);
  });

  it.each(['students', 'classes', 'staff'])(
    'FR-028: %s live pull is bound to the actor school leaf',
    async (table) => {
      const { prisma, queries } = captureQueries();
      await pullOfflineTable(prisma, table, TENANT_ID, null, SCHOOL_A_SCOPE);
      expect(queries[0].text).toContain('organization_id = ANY(');
      expect(queries[0].params).toContainEqual([SCHOOL_A_ID]);
    },
  );

  it('FR-028: a school-scoped actor with no authorized school matches nothing (fail closed)', async () => {
    const { prisma, queries } = captureQueries();
    await pullOfflineTable(prisma, 'students', TENANT_ID, null, {
      tenantWide: false,
      organizationIds: [],
    });
    expect(queries[0].text).toContain('organization_id = ANY(');
    expect(queries[0].params).toContainEqual([]);
  });

  it('FR-028: a tenant-wide actor keeps the tenant predicate with no school filter', async () => {
    const { prisma, queries } = captureQueries();
    await pullOfflineTable(
      prisma,
      'students',
      TENANT_ID,
      null,
      TENANT_WIDE_SCOPE,
    );
    expect(queries[0].text).not.toContain('organization_id = ANY(');
    expect(queries[0].params).toContain(TENANT_ID);
  });

  it('FR-028: tombstones for school A never name school B rows', async () => {
    const { prisma, queries } = captureQueries();
    await pullOfflineTombstones(
      prisma,
      'students',
      TENANT_ID,
      SINCE,
      SCHOOL_A_SCOPE,
    );
    expect(queries[0].text).toContain('organization_id = ANY(');
    expect(JSON.stringify(queries[0].params)).not.toContain(SCHOOL_B_ID);
    expect(queries[0].params).toContainEqual([SCHOOL_A_ID]);
  });

  it('FR-028: subjects carry no organization_id column, so they stay tenant reference data', async () => {
    const { prisma, queries } = captureQueries();
    await pullOfflineTable(prisma, 'subjects', TENANT_ID, null, SCHOOL_A_SCOPE);
    expect(queries[0].text).not.toContain('organization_id = ANY(');
  });
});
