import {
  FinanceExportsService,
  exportState,
  FINANCE_EXPORT_MAX_ROWS,
} from '../finance-exports.service';
import { prismaMock, principal, INTENT } from './row-fixtures';

const id = 'abababab-abab-4bab-8bab-abababababab';

describe('FR-020 snapshot export with disclosure, expiry and revocation', () => {
  it('derives ready/expired/revoked from the stored record', () => {
    const now = new Date('2026-11-10T12:00:00Z');
    expect(
      exportState(
        {
          revoked_at: null,
          download_expires_at: new Date('2026-11-10T12:10:00Z'),
        },
        now,
      ),
    ).toBe('ready');
    expect(
      exportState(
        {
          revoked_at: null,
          download_expires_at: new Date('2026-11-10T11:59:00Z'),
        },
        now,
      ),
    ).toBe('expired');
    expect(
      exportState(
        {
          revoked_at: now,
          download_expires_at: new Date('2026-11-10T12:10:00Z'),
        },
        now,
      ),
    ).toBe('revoked');
  });

  it('a revoked or expired export is not retrievable (uniform 404)', async () => {
    const prisma = prismaMock();
    prisma.finance_exports.findFirst.mockResolvedValue({
      id,
      revoked_at: new Date(),
      download_expires_at: new Date(Date.now() + 60_000),
    });
    await expect(
      new FinanceExportsService(prisma as never).retrieve(principal(), id),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('refuses a cohort larger than the snapshot limit instead of truncating', async () => {
    const prisma = prismaMock();
    prisma.ledger_settlements.count.mockResolvedValue(
      FINANCE_EXPORT_MAX_ROWS + 1,
    );
    await expect(
      new FinanceExportsService(prisma as never).generate(principal(), {
        intent_id: INTENT,
        kind: 'settlements',
        as_of: '2026-11-01T00:00:00Z',
        purpose: 'term audit',
        irreversible_disclosure_acknowledged: true,
      }),
    ).rejects.toMatchObject({ status: 422 });
    expect(prisma.finance_exports.create).not.toHaveBeenCalled();
  });
});
