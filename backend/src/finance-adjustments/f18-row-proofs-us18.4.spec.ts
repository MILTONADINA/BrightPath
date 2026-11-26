import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  FINANCE_EXPORT_DISCLOSURE,
  FINANCE_EXPORT_MAX_ROWS,
  FinanceExportsService,
  exportState,
} from './finance-exports.service';
import { FinanceReportsService } from './finance-reports.service';
import {
  ACCOUNTING_EXPORT_CONTRACTS,
  accountingExportAdmissible,
} from './finance-controls.contract';
import { REPORT_KINDS } from './dto/finance-adjustments-report.dto';
import { FINANCE_ADJUSTMENTS_OPERATIONS } from './finance-adjustments.catalogue';
import {
  INTENT,
  PREPARER,
  SCHOOL,
  TENANT,
  principal,
  prismaMock,
  settlementRow,
} from './rows/row-fixtures';

/**
 * US-18.4 row proof: an export is a stable snapshot of one complete as-of
 * cohort that says what it is, an over-large cohort is refused rather than
 * capped, and any accounting or tax output stays unavailable without its own
 * jurisdiction contract (FR-020, BP-FIN-EXPORT-001; FR-023,
 * BP-FINANCE-ACCOUNTING-EXPORT-001).
 */

const AS_OF = '2026-11-01T00:00:00.000Z';

function exportDto() {
  return {
    intent_id: INTENT,
    kind: 'settlements' as const,
    as_of: AS_OF,
    purpose: 'term audit',
    irreversible_disclosure_acknowledged: true as const,
  };
}

describe('US-18.4 an export snapshots one cohort and never claims a capped traversal is complete', () => {
  it('the export binds the same cohort digest as the view of that as-of cohort and discloses irreversibility', async () => {
    const prisma = prismaMock();
    prisma.ledger_settlements.groupBy.mockResolvedValue([
      { currency: 'KES', _sum: { amount_minor: 150000n } },
    ]);
    prisma.ledger_settlements.count.mockResolvedValue(1);
    prisma.ledger_settlements.findMany.mockResolvedValue([settlementRow()]);
    prisma.finance_exports.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) => ({
        id: 'exp-1',
        revoked_at: null,
        ...data,
      }),
    );

    const exporter = new FinanceExportsService(prisma as never);
    const result = await exporter.generate(
      principal({ operationId: 'finance.export.generate' }),
      exportDto(),
    );

    expect(result.disclosure).toBe(FINANCE_EXPORT_DISCLOSURE);
    expect(result.cohort_digest).toMatch(/^[0-9a-f]{64}$/);
    expect(result.row_count).toBe(1);
    expect(result.state).toBe('ready');

    const persisted = prisma.finance_exports.create.mock.calls[0][0].data;
    expect(persisted).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      kind: 'settlements',
      cohort_digest: result.cohort_digest,
      row_count: 1,
      created_by: PREPARER,
    });
    // The snapshot is the cohort at the requested as-of instant, not "now".
    expect(persisted.as_of).toEqual(new Date(AS_OF));
    // The generation audit is written in the same transaction.
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: 'finance.export.generated' }),
    });

    // The paged view of the same as-of cohort carries the same digest: the
    // export equals the view and says so, and nothing was converted.
    const view = await new FinanceReportsService(prisma as never).view(
      principal({ operationId: 'finance.report.view' }),
      'settlements',
      { as_of: AS_OF },
    );
    expect(view.cohort_digest).toBe(result.cohort_digest);
    expect(view.settlement_count).toBe(1);
    expect(view.currency_groups.map((g) => g.currency)).toEqual(['KES']);
    expect(result.as_of).toBe(view.as_of);
  });

  it('refuses a cohort above the export limit instead of truncating it and calling it complete', async () => {
    const prisma = prismaMock();
    prisma.ledger_settlements.groupBy.mockResolvedValue([
      { currency: 'KES', _sum: { amount_minor: 1n } },
    ]);
    prisma.ledger_settlements.count.mockResolvedValue(
      FINANCE_EXPORT_MAX_ROWS + 1,
    );
    prisma.finance_exports.create.mockResolvedValue({ id: 'never' });

    let caught: unknown;
    try {
      await new FinanceExportsService(prisma as never).generate(
        principal({ operationId: 'finance.export.generate' }),
        exportDto(),
      );
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(DomainException);
    expect((caught as DomainException).code).toBe(
      ErrorCode.FINANCE_EXPORT_TOO_LARGE,
    );
    // No capped page was read and no export row was recorded, so a partial
    // traversal can never be presented as the complete cohort.
    expect(prisma.ledger_settlements.findMany).not.toHaveBeenCalled();
    expect(prisma.finance_exports.create).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('a revoked or expired export cannot be retrieved, and readiness is a function of the stored facts', async () => {
    const prisma = prismaMock();
    const stored = {
      id: 'exp-1',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      as_of: new Date(AS_OF),
      cohort_digest: 'd'.repeat(64),
      row_count: 1,
      download_expires_at: new Date('2026-11-20T00:00:00.000Z'),
      revoked_at: new Date('2026-11-21T00:00:00.000Z'),
      disclosure: FINANCE_EXPORT_DISCLOSURE,
      intent_id: INTENT,
      snapshot: { projection: {}, rows: [] },
    };
    prisma.finance_exports.findFirst.mockResolvedValue(stored);

    let caught: unknown;
    try {
      await new FinanceExportsService(prisma as never).retrieve(
        principal({ operationId: 'finance.export.retrieve' }),
        'exp-1',
      );
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(DomainException);
    expect((caught as DomainException).code).toBe(
      ErrorCode.FINANCE_RESOURCE_NOT_FOUND,
    );
    // The lookup carried the explicit tenant and leaf-school predicate that
    // Prisma's service role needs (FR-001).
    expect(
      prisma.finance_exports.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      id: 'exp-1',
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    // Revocation stops new downloads; expiry itself is a stored-fact check.
    expect(
      exportState(
        {
          revoked_at: null,
          download_expires_at: new Date('2026-11-20T00:00:00.000Z'),
        },
        new Date('2026-11-25T00:00:00.000Z'),
      ),
    ).toBe('expired');
  });

  it('accounting and tax output stays unavailable without its own jurisdiction contract', () => {
    // No contract is admitted today, so the export is refused for every input.
    expect(ACCOUNTING_EXPORT_CONTRACTS).toEqual([]);
    expect(accountingExportAdmissible()).toBe(false);
    // The predicate is not vacuous: a complete approved contract would admit.
    expect(
      accountingExportAdmissible([
        {
          jurisdiction: 'KE',
          version: 'v1',
          debit_credit_mapping_ref: 'mapping-1',
          target_acknowledgement_ref: 'ack-1',
          approved: true,
        },
      ]),
    ).toBe(true);
    // The export vocabulary is one closed value, so no client can ask for an
    // accounting or tax export kind, and no such operation is in the catalogue.
    expect([...REPORT_KINDS]).toEqual(['settlements']);
    expect(
      FINANCE_ADJUSTMENTS_OPERATIONS.filter((op) =>
        /accounting|tax|journal/i.test(`${op.id} ${op.path}`),
      ),
    ).toEqual([]);
  });
});
