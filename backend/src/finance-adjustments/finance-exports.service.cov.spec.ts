import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

jest.mock('./finance-report-projection.helper', () => ({
  projectCohort: jest.fn(),
  settlementCohortWhere: jest.fn(),
}));
jest.mock('./finance-adjustments-intent.helper', () => ({
  ...jest.requireActual('./finance-adjustments-intent.helper'),
  writeFinanceAdjustmentsAudit: jest.fn().mockResolvedValue(undefined),
}));

import { writeFinanceAdjustmentsAudit } from './finance-adjustments-intent.helper';
import {
  projectCohort,
  settlementCohortWhere,
} from './finance-report-projection.helper';
import {
  exportState,
  FINANCE_EXPORT_DISCLOSURE,
  FINANCE_EXPORT_MAX_ROWS,
  FinanceExportsService,
} from './finance-exports.service';

const P = {
  tenantId: 'ten-1',
  organizationId: 'org-1',
  actorId: 'act-1',
  operationId: 'op-1',
};
const LEAF = { tenant_id: 'ten-1', organization_id: 'org-1' };
const INTENT = '11111111-1111-4111-8111-111111111111';

const settlementRow = {
  id: 's1',
  kind: 'payment',
  reference: 'ref',
  payer_ref: 'payer',
  captured_on: new Date('2026-05-04T00:00:00Z'),
  amount_minor: 1500n,
  currency: 'USD',
};
const exportRow = (over: Record<string, unknown> = {}) => ({
  id: 'ex-1',
  as_of: new Date('2026-06-01T00:00:00Z'),
  cohort_digest: 'cd',
  row_count: 1,
  download_expires_at: new Date(Date.now() + 60_000),
  revoked_at: null,
  intent_id: INTENT,
  request_digest: 'x',
  snapshot: {
    projection: { currency_groups: [{ currency: 'USD' }] },
    rows: [{ settlement_id: 's1' }],
  },
  ...over,
});

function build() {
  const tx = {
    ledger_settlements: {
      findMany: jest.fn().mockResolvedValue([settlementRow]),
    },
    finance_exports: {
      create: jest
        .fn()
        .mockImplementation(async ({ data }) => exportRow({ ...data })),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
  };
  const prisma = {
    finance_exports: { findFirst: jest.fn() },
    $transaction: jest.fn((cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  return { tx, prisma, svc: new FinanceExportsService(prisma as never) };
}

describe('FinanceExportsService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (projectCohort as jest.Mock).mockResolvedValue({
      settlement_count: 1,
      cohort_digest: 'cd',
      currency_groups: [{ currency: 'USD' }],
    });
    (settlementCohortWhere as jest.Mock).mockReturnValue({
      tenant_id: 'ten-1',
    });
  });

  it('generate snapshots the scoped cohort, audits, and returns a non-replayed response', async () => {
    const { tx, prisma, svc } = build();
    prisma.finance_exports.findFirst.mockResolvedValue(null);
    const out = await svc.generate(
      P as never,
      {
        intent_id: INTENT,
        kind: 'settlements',
        purpose: 'audit',
        as_of: '2026-06-01',
      } as never,
    );
    expect(prisma.finance_exports.findFirst).toHaveBeenCalledWith({
      where: { ...LEAF, intent_id: INTENT },
    });
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'RepeatableRead',
    });
    expect(tx.ledger_settlements.findMany).toHaveBeenCalledWith({
      where: { tenant_id: 'ten-1' },
      orderBy: { id: 'asc' },
      take: FINANCE_EXPORT_MAX_ROWS + 1,
    });
    const data = tx.finance_exports.create.mock.calls[0][0].data;
    expect(data).toEqual(
      expect.objectContaining({
        ...LEAF,
        kind: 'settlements',
        purpose: 'audit',
        row_count: 1,
        created_by: 'act-1',
        intent_id: INTENT,
        cohort_digest: 'cd',
      }),
    );
    expect(data.snapshot.rows[0]).toEqual(
      expect.objectContaining({
        settlement_id: 's1',
        captured_on: '2026-05-04',
      }),
    );
    expect(writeFinanceAdjustmentsAudit).toHaveBeenCalledWith(
      tx,
      P,
      'finance.export.generated',
      'finance_export',
      'ex-1',
      INTENT,
    );
    expect(out).toEqual(
      expect.objectContaining({
        id: 'ex-1',
        state: 'ready',
        replayed: false,
        disclosure: FINANCE_EXPORT_DISCLOSURE,
      }),
    );
  });

  it('generate refuses a cohort over the export limit without writing', async () => {
    const { tx, prisma, svc } = build();
    prisma.finance_exports.findFirst.mockResolvedValue(null);
    (projectCohort as jest.Mock).mockResolvedValue({
      settlement_count: FINANCE_EXPORT_MAX_ROWS + 1,
    });
    const err = await svc
      .generate(
        P as never,
        {
          intent_id: INTENT,
          kind: 'settlements',
          purpose: 'p',
          as_of: '2026-06-01',
        } as never,
      )
      .catch((e) => e);
    expect(err).toBeInstanceOf(DomainException);
    expect(err.code).toBe(ErrorCode.FINANCE_EXPORT_TOO_LARGE);
    expect(tx.finance_exports.create).not.toHaveBeenCalled();
  });

  it('retrieve returns the stored snapshot and audits the download; hides other leaves and non-ready exports', async () => {
    const { prisma, svc } = build();
    prisma.finance_exports.findFirst.mockResolvedValueOnce(exportRow());
    const out = await svc.retrieve(P as never, 'ex-1');
    expect(prisma.finance_exports.findFirst).toHaveBeenCalledWith({
      where: { id: 'ex-1', ...LEAF },
    });
    expect(out.rows).toEqual([{ settlement_id: 's1' }]);
    expect(out.currency_groups).toEqual([{ currency: 'USD' }]);
    expect(writeFinanceAdjustmentsAudit).toHaveBeenCalledWith(
      expect.anything(),
      P,
      'finance.export.downloaded',
      'finance_export',
      'ex-1',
      INTENT,
    );

    prisma.finance_exports.findFirst.mockResolvedValueOnce(null);
    await expect(svc.retrieve(P as never, 'ex-2')).rejects.toMatchObject({
      code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
    });
    prisma.finance_exports.findFirst.mockResolvedValueOnce(
      exportRow({ revoked_at: new Date() }),
    );
    await expect(svc.retrieve(P as never, 'ex-1')).rejects.toMatchObject({
      code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
    });
  });

  it('revoke stamps the scoped row once, audits only the winning revoke, and reports the state', async () => {
    const { tx, prisma, svc } = build();
    tx.finance_exports.findFirst.mockResolvedValue({ id: 'ex-1' });
    tx.finance_exports.updateMany.mockResolvedValue({ count: 1 });
    prisma.finance_exports.findFirst.mockResolvedValue(
      exportRow({ revoked_at: new Date() }),
    );
    const out = await svc.revoke(P as never, 'ex-1', {
      intent_id: INTENT,
    } as never);
    expect(tx.finance_exports.updateMany).toHaveBeenCalledWith({
      where: { id: 'ex-1', ...LEAF, revoked_at: null },
      data: { revoked_at: expect.any(Date), revoked_by: 'act-1' },
    });
    expect(writeFinanceAdjustmentsAudit).toHaveBeenCalledWith(
      tx,
      P,
      'finance.export.revoked',
      'finance_export',
      'ex-1',
      INTENT,
    );
    expect(out.state).toBe('revoked');

    jest.clearAllMocks();
    tx.finance_exports.updateMany.mockResolvedValue({ count: 0 });
    await svc.revoke(P as never, 'ex-1', { intent_id: INTENT } as never);
    expect(writeFinanceAdjustmentsAudit).not.toHaveBeenCalled();
  });

  it('revoke hides an export outside the leaf scope, before and after the update', async () => {
    const { tx, prisma, svc } = build();
    tx.finance_exports.findFirst.mockResolvedValue(null);
    await expect(
      svc.revoke(P as never, 'x', { intent_id: INTENT } as never),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
    });
    tx.finance_exports.findFirst.mockResolvedValue({ id: 'x' });
    tx.finance_exports.updateMany.mockResolvedValue({ count: 1 });
    prisma.finance_exports.findFirst.mockResolvedValue(null);
    await expect(
      svc.revoke(P as never, 'x', { intent_id: INTENT } as never),
    ).rejects.toMatchObject({
      code: ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
    });
  });

  it('exportState distinguishes revoked, expired and ready', () => {
    const now = new Date('2026-01-01T00:00:00Z');
    expect(
      exportState(
        { revoked_at: now, download_expires_at: new Date('2027-01-01') },
        now,
      ),
    ).toBe('revoked');
    expect(
      exportState({ revoked_at: null, download_expires_at: now }, now),
    ).toBe('expired');
    expect(
      exportState(
        { revoked_at: null, download_expires_at: new Date('2027-01-01') },
        now,
      ),
    ).toBe('ready');
  });
});
