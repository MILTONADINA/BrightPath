import { ErrorCode } from '../common/errors/error-codes';

jest.mock('./finance-report-projection.helper', () => ({
  projectCohort: jest.fn(),
  settlementCohortWhere: jest.fn(),
}));
jest.mock('./finance-adjustments-intent.helper', () => ({
  ...jest.requireActual('./finance-adjustments-intent.helper'),
  writeFinanceAdjustmentsAudit: jest.fn().mockResolvedValue(undefined),
}));

import {
  projectCohort,
  settlementCohortWhere,
} from './finance-report-projection.helper';
import {
  FINANCE_EXPORT_MAX_ROWS,
  FinanceExportsService,
} from './finance-exports.service';

/**
 * INV-TRUTH-004 / FR-020 (BP-FIN-EXPORT-001): an export snapshots one
 * COMPLETE cohort. Its row_count is never the length of a read capped at the
 * export limit: a read that reaches the limit refuses the export.
 */
const P = {
  tenantId: 'ten-1',
  organizationId: 'org-1',
  actorId: 'act-1',
  operationId: 'op-1',
};
const DTO = {
  intent_id: '11111111-1111-4111-8111-111111111111',
  kind: 'settlements',
  purpose: 'audit',
  as_of: '2026-06-01',
};

function build(cohortRows: number) {
  const tx = {
    ledger_settlements: {
      // Honours `take`, as the database does.
      findMany: jest.fn(async ({ take }: { take: number }) =>
        Array.from({ length: Math.min(cohortRows, take) }, (_, n) => ({
          id: `s${n}`,
          kind: 'payment',
          reference: `ref-${n}`,
          payer_ref: 'payer',
          captured_on: new Date('2026-05-04T00:00:00Z'),
          amount_minor: 100n,
          currency: 'USD',
        })),
      ),
    },
    finance_exports: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'ex-1',
        as_of: new Date('2026-06-01T00:00:00Z'),
        cohort_digest: 'cd',
        download_expires_at: new Date(Date.now() + 60_000),
        revoked_at: null,
        ...data,
      })),
    },
  };
  const prisma = {
    finance_exports: { findFirst: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  return { tx, svc: new FinanceExportsService(prisma as never) };
}

describe('FR-020 export row_count is the complete cohort (INV-TRUTH-004)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // The projection admits the cohort; the snapshot read then finds more.
    (projectCohort as jest.Mock).mockResolvedValue({
      settlement_count: FINANCE_EXPORT_MAX_ROWS,
      cohort_digest: 'cd',
      currency_groups: [{ currency: 'USD' }],
    });
    (settlementCohortWhere as jest.Mock).mockReturnValue({
      tenant_id: 'ten-1',
      organization_id: 'org-1',
    });
  });

  it('FR-020 refuses with FINANCE.EXPORT.TOO_LARGE when the snapshot read exceeds the export limit, instead of snapshotting a prefix', async () => {
    const { tx, svc } = build(FINANCE_EXPORT_MAX_ROWS + 7);
    await expect(svc.generate(P as never, DTO as never)).rejects.toMatchObject({
      code: ErrorCode.FINANCE_EXPORT_TOO_LARGE,
    });
    expect(tx.finance_exports.create).not.toHaveBeenCalled();
  });

  it('FR-020 a cohort of exactly the export limit is snapshotted whole with its true row_count', async () => {
    const { tx, svc } = build(FINANCE_EXPORT_MAX_ROWS);
    const out = await svc.generate(P as never, DTO as never);
    expect(out.row_count).toBe(FINANCE_EXPORT_MAX_ROWS);
    expect(tx.finance_exports.create.mock.calls[0][0].data.row_count).toBe(
      FINANCE_EXPORT_MAX_ROWS,
    );
  });
});
