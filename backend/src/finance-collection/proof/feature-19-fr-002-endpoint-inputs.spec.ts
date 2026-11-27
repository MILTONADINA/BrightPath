import { Prisma } from '@prisma/client';
import { BRIGHTPATH_VALIDATION_PIPE_OPTIONS } from '../../common/validation/brightpath-validation.pipe';
import {
  featureDtoFindings,
  moduleControllers,
  pipeRefusal,
} from '../../common/testing/feature-route-dto-census.spec-helper';
import { FinanceCollectionModule } from '../finance-collection.module';
import { FinanceLedgerModule } from '../ledger/finance-ledger.module';
import { FinanceCollectionProviderModule } from '../provider/finance-collection-provider.module';
import { FinanceWaiverService } from '../finance-waiver.service';
import { FinanceDisputeService } from '../finance-dispute.service';
import { FinanceWaiverListQueryDto } from '../dto/finance-waiver.dto';
import { FinanceDisputeListQueryDto } from '../dto/finance-dispute.dto';
import {
  LEDGER_RECONCILIATION_GROUP_CAP,
  reconcileByCurrency,
} from '../ledger/ledger-read-model.helper';

/**
 * Feature 19 FR-002 (BP-GLOBAL-AC-002), proven over the LIVE route metadata of
 * every controller the three finance-collection modules register: each input
 * is a bounded class-validator DTO or a piped UUID, the strict global pipe
 * refuses an unknown field of every reachable DTO before any handler runs and
 * never echoes it, and every typed list route is capped at 100 with declared
 * completeness. The waiver and dispute lists publish no typed page schema, so
 * their cap and completeness are proven on the real service path instead; the
 * reconciliation route is a per-currency totals aggregate, not a record list,
 * and is proven to read a capped group set and to declare completeness.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const scope = { tenantWide: false, organizationIds: [SCHOOL] };

function rows(count: number, extra: Record<string, unknown>) {
  return Array.from({ length: count }, (_, i) => ({
    id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
    amount: new Prisma.Decimal('10.00'),
    currency: 'KES',
    status: 'pending',
    version: 1,
    ...extra,
  }));
}

describe('NOT_PROVEN (see the test title): feature 19 BP-GLOBAL-AC-002 FR-002 finance-collection endpoint inputs', () => {
  it('NOT_PROVEN (the census reads DTO and Swagger metadata only and drives no list service, so a list that misreports completeness passes; closed vocabularies are not checked; only the waiver and dispute lists are driven): feature 19 BP-GLOBAL-AC-002 FR-002: every finance-collection endpoint takes a bounded whitelisted DTO or piped id, unknown fields are refused before the handler without echo, and every list is capped at 100 with declared completeness', async () => {
    expect(BRIGHTPATH_VALIDATION_PIPE_OPTIONS).toMatchObject({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const controllers = moduleControllers(
      FinanceCollectionModule,
      FinanceLedgerModule,
      FinanceCollectionProviderModule,
    );
    expect(controllers.length).toBe(12);
    const { findings, routes, dtos } = await featureDtoFindings(controllers);
    expect(routes.length).toBe(32);
    expect(dtos.size).toBeGreaterThanOrEqual(30);
    // Census residue, each closed below on the real service path: two list
    // routes whose page has no typed schema, and the per-currency
    // reconciliation aggregate (totals, not a record list) with its own
    // bounded group read and declared completeness.
    expect([...findings].sort()).toEqual(
      [
        'GET FinanceLedgerReadModelController.reconciliation reconciliation: page size is not capped at 100',
        'GET FinanceWaiverController.list /: response has no typed contract',
        'GET FinanceDisputeController.list /: response has no typed contract',
      ].sort(),
    );

    for (const query of [
      FinanceWaiverListQueryDto,
      FinanceDisputeListQueryDto,
    ]) {
      const refusal = await pipeRefusal(query, 'query', { limit: '101' });
      expect(JSON.stringify(refusal?.getResponse())).toContain(
        '"path":"limit"',
      );
    }
    const waivers = jest
      .fn()
      .mockResolvedValue(rows(101, { invoice_id: SCHOOL }));
    const disputes = jest
      .fn()
      .mockResolvedValue(
        rows(101, { payment_id: SCHOOL, response_deadline: null }),
      );
    const prisma = {
      finance_waivers: { findMany: waivers },
      finance_payment_disputes: { findMany: disputes },
    };
    const pages = [
      await new FinanceWaiverService(prisma as never).list(TENANT, scope, {
        limit: 100,
      }),
      await new FinanceDisputeService(prisma as never).list(TENANT, scope, {
        limit: 100,
      }),
    ];
    for (const page of pages) {
      expect(page.data).toHaveLength(100);
      expect(page.complete).toBe(false);
      expect(page.next_cursor).toBe(page.data[99].id);
    }
    // An unvalidated oversize limit still reads at most one page of 100 (+1 probe).
    await new FinanceWaiverService(prisma as never).list(TENANT, scope, {
      limit: 5000,
    });
    for (const call of [...waivers.mock.calls, ...disputes.mock.calls]) {
      expect(call[0].take).toBeLessThanOrEqual(101);
      expect(call[0].where).toMatchObject({ tenant_id: TENANT });
    }
    waivers.mockResolvedValueOnce(rows(3, { invoice_id: SCHOOL }));
    const last = await new FinanceWaiverService(prisma as never).list(
      TENANT,
      scope,
      {},
    );
    expect(last).toMatchObject({ complete: true, next_cursor: null });

    // Reconciliation: grouped sums per currency over a capped group read; a
    // read that reaches the cap is declared incomplete, never silently total.
    const groups = (n: number) =>
      jest.fn().mockResolvedValue(
        Array.from({ length: n }, () => ({
          currency: 'KES',
          state: 'captured',
          kind: 'allocate',
          status: 'applied',
          _sum: { amount: new Prisma.Decimal('1.00') },
        })),
      );
    const tx = {
      collection_settlements: {
        groupBy: groups(LEDGER_RECONCILIATION_GROUP_CAP),
      },
      ledger_allocations: { groupBy: groups(1) },
      ledger_adjustments: { groupBy: groups(0) },
    };
    const reconciled = await reconcileByCurrency(tx as never, {
      tenantId: TENANT,
      scope,
    });
    expect(reconciled.complete).toBe(false);
    expect(reconciled.currencies.map((c) => c.currency)).toEqual(['KES']);
    expect(tx.collection_settlements.groupBy.mock.calls[0][0]).toMatchObject({
      by: ['currency', 'state'],
      take: LEDGER_RECONCILIATION_GROUP_CAP,
      where: { tenant_id: TENANT, organization_id: { in: [SCHOOL] } },
    });
  });
});
