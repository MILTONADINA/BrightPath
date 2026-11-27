import { listUniversityExamRegistrations } from './university-exam-organization.helper';

const TENANT = '22222222-2222-4222-8222-222222222222';
const ORG = '11111111-1111-4111-8111-111111111111';

function run(organizationIds: string[]) {
  const queryRaw = jest.fn().mockResolvedValue([]);
  const prisma = { $queryRaw: queryRaw };
  const context = {
    tenantId: TENANT,
    organizationScope: { tenantWide: false, organizationIds },
  };
  return {
    queryRaw,
    result: listUniversityExamRegistrations(
      prisma as never,
      context as never,
      {} as never,
    ),
  };
}

describe('listUniversityExamRegistrations organization scope', () => {
  it('a scoped actor with no schools matches nothing instead of throwing', async () => {
    const { queryRaw, result } = run([]);
    await expect(result).resolves.toEqual([]);
    const sql = queryRaw.mock.calls[0][0] as { sql: string };
    expect(sql.sql).toContain('AND FALSE');
    expect(sql.sql).not.toContain('organization_id IN');
  });

  it('binds each school id as a uuid-cast parameter', async () => {
    const { queryRaw, result } = run([ORG]);
    await result;
    const sql = queryRaw.mock.calls[0][0] as { sql: string; values: unknown[] };
    expect(sql.sql).toContain('s.organization_id IN (?::uuid)');
    expect(sql.values).toContain(ORG);
  });
});
