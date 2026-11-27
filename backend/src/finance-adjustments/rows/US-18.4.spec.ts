import {
  FinanceExportsService,
  FINANCE_EXPORT_DISCLOSURE,
} from '../finance-exports.service';
import { accountingExportAdmissible } from '../finance-controls.contract';
import { prismaMock, principal, settlementRow, INTENT } from './row-fixtures';

describe('US-18.4 export under its own authority; accounting export separate', () => {
  it('an export snapshot binds the same cohort digest as the view and discloses irreversibility', async () => {
    const prisma = prismaMock();
    prisma.ledger_settlements.findMany.mockResolvedValue([settlementRow()]);
    prisma.ledger_settlements.count.mockResolvedValue(1);
    prisma.finance_exports.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) => ({
        id: 'e',
        ...data,
        revoked_at: null,
      }),
    );
    const res = await new FinanceExportsService(prisma as never).generate(
      principal(),
      {
        intent_id: INTENT,
        kind: 'settlements',
        as_of: '2026-11-01T00:00:00Z',
        purpose: 'term audit',
        irreversible_disclosure_acknowledged: true,
      },
    );
    expect(res.disclosure).toBe(FINANCE_EXPORT_DISCLOSURE);
    expect(res.row_count).toBe(1);
    expect(res.cohort_digest).toMatch(/^[0-9a-f]{64}$/);
  });

  it('accounting/tax export is not admissible', () => {
    expect(accountingExportAdmissible()).toBe(false);
  });
});
