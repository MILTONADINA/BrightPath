import { Prisma } from '@prisma/client';
import { AssetJourneyCustodyReportService } from './asj-reports-custody.service';
import { AssetJourneyReportsService } from './asj-reports.service';
import { SCHOOL, SCOPE, makeFakePrisma } from './asj-test-fixtures.spec-helper';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));
import { resolveJourneyScope } from './asj-context.helper';

/**
 * INV-TRUTH-004 / Feature 58 FR-010 (US-58.5): the report completeness count
 * `rowsWithMissingFields` describes the rows of THIS page (the portal reads it
 * as "N rows on this page"), never the one-row look-ahead past the page, and
 * the response states the cohort size (cohort.total) and that more pages
 * exist (meta.hasMore) beside it. The cohort here is larger than the page.
 */
const COHORT = 150;
const PAGE = 100;
/** Rows 90.. lack a value: 10 on the page, the look-ahead row and 49 after. */
const lacks = (n: number) => n >= 90;
const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function cohortPrisma(row: (n: number) => Record<string, unknown>) {
  const prisma = makeFakePrisma();
  prisma.assets.findMany.mockImplementation(
    async ({ take }: { take: number }) =>
      Array.from({ length: Math.min(COHORT, take) }, (_, n) => row(n)),
  );
  prisma.assets.count.mockResolvedValue(COHORT);
  return prisma;
}

describe('FR-010 report completeness is page-local and says so (INV-TRUTH-004)', () => {
  beforeEach(() =>
    (resolveJourneyScope as jest.Mock).mockReset().mockResolvedValue(SCOPE),
  );

  it('US-58.5 register: rowsWithMissingFields counts the page rows only, with the cohort total and hasMore beside it', async () => {
    const prisma = cohortPrisma((n) => ({
      id: id(n),
      asset_code: `A-${n}`,
      asset_name: `Asset ${n}`,
      asset_category_id: 'cat',
      status: 'in_use',
      condition: 'good',
      purchase_date: new Date('2026-01-01T00:00:00Z'),
      purchase_price: lacks(n) ? null : new Prisma.Decimal('10'),
      purchase_currency: 'GHS',
      custody_version: 1,
      created_at: new Date('2026-01-01T00:00:00Z'),
    }));
    const out = await new AssetJourneyReportsService(prisma as never).register(
      SCOPE.actorId,
      { organizationId: SCHOOL, limit: PAGE },
    );
    expect(out.data).toHaveLength(PAGE);
    expect(out.completeness.rowsWithMissingFields).toBe(10);
    expect(out.cohort.total).toBe(COHORT);
    expect(out.meta.hasMore).toBe(true);
  });

  it('US-58.5 custody: rowsWithMissingFields counts the page rows only, with the cohort total and hasMore beside it', async () => {
    const prisma = cohortPrisma((n) => ({
      id: id(n),
      status: 'in_use',
      location: lacks(n) ? null : 'Store',
      assigned_to: null,
      custody_version: 1,
    }));
    const out = await new AssetJourneyCustodyReportService(
      prisma as never,
    ).custody(SCOPE.actorId, { organizationId: SCHOOL, limit: PAGE });
    expect(out.data).toHaveLength(PAGE);
    expect(out.completeness.rowsWithMissingFields).toBe(10);
    expect(out.cohort.total).toBe(COHORT);
    expect(out.meta.hasMore).toBe(true);
  });
});
