import { projectCohort } from '../finance-report-projection.helper';
import { prismaMock, principal } from './row-fixtures';

describe('FR-012 one cohort with scope, as-of, version and source identity', () => {
  it('binds as-of, source version and digest to the cohort and changes when the cohort changes', async () => {
    const asOf = new Date('2026-11-10T12:00:00.000Z');
    const prisma = prismaMock();
    prisma.ledger_settlements.groupBy.mockResolvedValue([
      { currency: 'KES', _sum: { amount_minor: 1000n } },
    ]);
    prisma.ledger_settlements.count.mockResolvedValue(1);
    const a = await projectCohort(prisma as never, principal(), { asOf });
    expect(a.as_of).toBe(asOf.toISOString());
    expect(a.source_version).toBe('1:0');
    prisma.ledger_settlements.count.mockResolvedValue(2);
    prisma.ledger_settlements.groupBy.mockResolvedValue([
      { currency: 'KES', _sum: { amount_minor: 2000n } },
    ]);
    const b = await projectCohort(prisma as never, principal(), { asOf });
    expect(b.cohort_digest).not.toBe(a.cohort_digest);
  });

  it('every cohort query is bounded by as-of and the leaf scope', async () => {
    const asOf = new Date('2026-11-10T12:00:00.000Z');
    const prisma = prismaMock();
    await projectCohort(prisma as never, principal(), { asOf });
    const where = prisma.ledger_settlements.groupBy.mock.calls[0][0].where;
    expect(where).toMatchObject({
      created_at: { lte: asOf },
      tenant_id: expect.any(String),
      organization_id: expect.any(String),
    });
  });
});
