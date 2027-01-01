import {
  decodeListCursorId,
  decodeListCursorSequence,
  encodeListCursor,
} from '../../common/bound-list-cursor.helper';
import { Prisma } from '@prisma/client';
import {
  keysetTable,
  listHandlers,
  proveListPaging,
  vocabularyFindings,
  type ListDriver,
} from '../../common/testing/feature-list-proof.spec-helper';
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
import { listFeeItems } from '../fee-policy/finance-fee-item-rules.helper';
import { FinanceFeeItemListQueryDto } from '../fee-policy/finance-fee-item.dto';
import { listBatchItems } from '../obligations/finance-obligation-read.helper';
import { FinanceObligationItemListQueryDto } from '../obligations/finance-obligation-batch.dto';
import { listAdjustments } from '../ledger/ledger-adjustment.helper';
import { listSettlementAllocations } from '../ledger/ledger-allocation.helper';
import { FinanceLedgerAdjustmentListQueryDto } from '../ledger/dto/ledger-credit.dto';
import { FinanceLedgerAllocationListQueryDto } from '../ledger/dto/ledger-allocation.dto';
import { FinanceFeeChoiceService } from '../choices/finance-fee-choice.service';
import { listReconcileIntents } from '../provider/provider-reconcile.helper';
import { FinanceCollectionProviderReconcileListQueryDto } from '../provider/dto/provider-reconcile.dto';

jest.mock('../ledger/ledger-headroom.helper', () => {
  const actual = jest.requireActual('../ledger/ledger-headroom.helper');
  return { ...actual, loadLedgerSettlement: jest.fn() };
});
import { loadLedgerSettlement } from '../ledger/ledger-headroom.helper';

/**
 * Feature 19 FR-002 (BP-GLOBAL-AC-002), proven over the LIVE route metadata of
 * every controller the three finance-collection modules register: each input
 * is a bounded class-validator DTO or a piped UUID, the strict global pipe
 * refuses an unknown field of every reachable DTO before any handler runs and
 * never echoes it, and every typed list route is capped at 100 with declared
 * completeness. The reconciliation route is a per-currency totals aggregate, not a record list,
 * and is proven to read a capped group set and to declare completeness.
 * Every list handler is enumerated from the controller metadata and driven
 * through its real service or query helper over 99, 100, 101 and 250 rows
 * with oversize limits; every enumerated input is a closed IsIn/IsEnum
 * vocabulary the real strict pipe enforces.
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

const asString = (c: string | number | undefined) =>
  typeof c === 'string' ? c : undefined;
const asNumber = (c: string | number | undefined) =>
  typeof c === 'number' ? c : undefined;
const ids = (total: number, extra: Record<string, unknown>) =>
  rows(total, extra);

/** Page shape every finance-collection list publishes (data/items + cursor + complete). */
function view<T extends string | number>(
  list: Array<Record<string, unknown>>,
  page: { next_cursor: T | null; complete: boolean },
  takes: number[],
  key: string,
) {
  expect(page.complete).toBe(page.next_cursor === null);
  return {
    ids: list.map((r) => r[key] as string | number),
    hasMore: !page.complete,
    nextCursor: page.next_cursor,
    takes,
  };
}

// Signed keyset cursors (G42): the paging proof speaks in row keys, the real
// list speaks in signed cursors. `sign` turns the proof's key into the list's
// cursor with the list's own binding; `named` decodes the returned cursor back
// to the key it names, so "the cursor is the last row" is checked through the
// real codec rather than assumed.
type SignedBinding = Parameters<typeof encodeListCursor>[1];
const sign = (key: string | number | undefined, binding: SignedBinding) =>
  key === undefined ? undefined : encodeListCursor(key, binding);
function named<T extends { next_cursor: string | null; complete: boolean }>(
  page: T,
  binding: SignedBinding,
): Omit<T, 'next_cursor'> & { next_cursor: string | number | null } {
  if (page.next_cursor === null) return { ...page, next_cursor: null };
  const key =
    binding.keyKind === 'sequence'
      ? decodeListCursorSequence(page.next_cursor, {
          ...binding,
          keyKind: 'sequence',
        })
      : decodeListCursorId(page.next_cursor, { ...binding, keyKind: 'id' });
  return { ...page, next_cursor: key ?? null };
}

const waivers: ListDriver = async (total, limit, cursor) => {
  const table = keysetTable(ids(total, { invoice_id: SCHOOL }), 'id');
  const page = await new FinanceWaiverService({
    finance_waivers: { findMany: table.findMany },
  } as never).list(
    TENANT,
    scope,
    Object.assign(new FinanceWaiverListQueryDto(), {
      limit,
      cursor: asString(cursor),
    }),
  );
  return view(page.data, page, table.takes, 'id');
};

const disputes: ListDriver = async (total, limit, cursor) => {
  const table = keysetTable(
    ids(total, { payment_id: SCHOOL, response_deadline: null }),
    'id',
  );
  const page = await new FinanceDisputeService({
    finance_payment_disputes: { findMany: table.findMany },
  } as never).list(
    TENANT,
    scope,
    Object.assign(new FinanceDisputeListQueryDto(), {
      limit,
      cursor: asString(cursor),
    }),
  );
  return view(page.data, page, table.takes, 'id');
};

const feeItems: ListDriver = async (total, limit, cursor) => {
  const table = keysetTable(
    ids(total, {
      item_key: 'tuition',
      academic_year_id: 'ay1',
      term_id: null,
      cohort_grade_level_id: 'g1',
      name: 'Tuition',
      category: 'tuition',
      due_rule: 'days_after_issue',
      due_offset: 14,
      supersedes_id: null,
    }),
    'id',
  );
  const binding = {
    endpoint: 'GET /finance/fee-items',
    keyKind: 'id' as const,
    filter: {
      organization_id: undefined,
      academic_year_id: undefined,
      status: undefined,
    },
    tenantId: TENANT,
    schoolIds: scope.organizationIds,
  };
  const page = await listFeeItems(
    { finance_fee_items: { findMany: table.findMany } } as never,
    TENANT,
    scope,
    Object.assign(new FinanceFeeItemListQueryDto(), {
      limit,
      cursor: sign(asString(cursor), binding),
    }),
  );
  return view(page.data, named(page, binding), table.takes, 'id');
};

const batchItems: ListDriver = async (total, limit, cursor) => {
  const items = Array.from({ length: total }, (_, i) => ({
    id: `item-${i + 1}`,
    sequence: i + 1,
    item_intent_id: 'i',
    student_id: `st-${i + 1}`,
    outcome: 'issued',
    refusal_reason: null,
    invoice_id: null,
    amount: null,
    currency: null,
  }));
  const table = keysetTable(items, 'sequence');
  const binding = {
    endpoint: 'GET /finance/obligation-batches/:id/items',
    keyKind: 'sequence' as const,
    filter: { batch_id: 'b1', outcome: undefined },
    tenantId: TENANT,
    schoolIds: [SCHOOL],
  };
  const page = await listBatchItems(
    { finance_obligation_batch_items: { findMany: table.findMany } } as never,
    TENANT,
    { id: 'b1', organization_id: SCHOOL },
    Object.assign(new FinanceObligationItemListQueryDto(), {
      limit,
      cursor: sign(asNumber(cursor), binding),
    }),
  );
  return view(page.data, named(page, binding), table.takes, 'sequence');
};

const adjustments =
  (kind: 'credit' | 'reversal'): ListDriver =>
  async (total, limit, cursor) => {
    const table = keysetTable(
      ids(total, {
        kind,
        origin: 'manual',
        obligation_id: null,
        settlement_id: null,
        correction_of: null,
      }),
      'id',
    );
    const binding = {
      endpoint:
        kind === 'credit' ? 'GET /finance/credits' : 'GET /finance/reversals',
      keyKind: 'id' as const,
      filter: { kind, status: undefined },
      tenantId: TENANT,
      schoolIds: scope.tenantWide ? null : scope.organizationIds,
    };
    const page = await listAdjustments(
      { ledger_adjustments: { findMany: table.findMany } } as never,
      TENANT,
      scope,
      kind,
      Object.assign(new FinanceLedgerAdjustmentListQueryDto(), {
        limit,
        cursor: sign(asString(cursor), binding),
      }),
    );
    return view(page.data, named(page, binding), table.takes, 'id');
  };

const allocationBinding = {
  endpoint: 'GET /finance/settlements/:id/allocations',
  keyKind: 'id' as const,
  filter: { settlement_id: 'set-1' },
  tenantId: TENANT,
  schoolIds: scope.tenantWide ? null : scope.organizationIds,
};
const allocations: ListDriver = async (total, limit, cursor) => {
  jest.mocked(loadLedgerSettlement).mockResolvedValue({
    id: 'set-1',
    organizationId: SCHOOL,
    state: 'confirmed',
    currency: 'KES',
    amount: new Prisma.Decimal('10'),
    netAllocated: new Prisma.Decimal('0'),
    returned: new Prisma.Decimal('0'),
    reserved: new Prisma.Decimal('0'),
    unallocated: new Prisma.Decimal('10'),
  } as never);
  const table = keysetTable(
    ids(total, {
      settlement_id: 'set-1',
      obligation_id: 'ob-1',
      kind: 'allocate',
      intent_id: 'i',
      cause_adjustment_id: null,
      created_at: new Date(0),
    }),
    'id',
  );
  const prisma = {
    $transaction: (fn: (tx: unknown) => unknown) =>
      fn({ ledger_allocations: { findMany: table.findMany } }),
  };
  const page = await listSettlementAllocations(
    prisma as never,
    TENANT,
    scope,
    'set-1',
    Object.assign(new FinanceLedgerAllocationListQueryDto(), {
      limit,
      cursor: sign(asString(cursor), allocationBinding),
    }),
  );
  return view(page.data, named(page, allocationBinding), table.takes, 'id');
};

const reconcile: ListDriver = async (total, limit, cursor) => {
  const table = keysetTable(
    ids(total, {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      effect_id: 'fx',
      catalogue_operation_id: 'op',
      provider_account_ref: 'acct',
      provider_reference: null,
      state: 'indeterminate',
      reserved_amount: new Prisma.Decimal('10.00'),
      evidence_conflict: null,
      created_at: new Date(0),
    }),
    'id',
  );
  const page = await listReconcileIntents(
    {
      provider_intents: { findMany: table.findMany },
      provider_settlements: { findMany: jest.fn().mockResolvedValue([]) },
      audit_logs: { groupBy: jest.fn().mockResolvedValue([]) },
    } as never,
    TENANT,
    scope,
    Object.assign(new FinanceCollectionProviderReconcileListQueryDto(), {
      limit,
      cursor: asString(cursor),
    }),
  );
  return view(page.items, page, table.takes, 'id');
};

/** The fee-drafting pick lists (INV-AUTHZ-614): one model each. */
const choices =
  (
    list: string,
    model: string,
    method:
      'schools' | 'academicYears' | 'terms' | 'gradeLevels' | 'feeStructures',
  ): ListDriver =>
  async (total, limit, cursor) => {
    const table = keysetTable(ids(total, { name: 'choice' }), 'id');
    const byYear = method === 'terms' || method === 'feeStructures';
    const binding = {
      endpoint: `GET /finance/fee-choices/${list}`,
      keyKind: 'id' as const,
      filter: byYear ? { year: SCHOOL } : {},
      tenantId: TENANT,
      schoolIds: scope.organizationIds,
    };
    const service = new FinanceFeeChoiceService({
      [model]: { findMany: table.findMany },
    } as never);
    const page = await service[method](TENANT, scope, {
      organization_id: SCHOOL,
      academic_year_id: SCHOOL,
      limit,
      cursor: sign(asString(cursor), binding),
    });
    return view(page.data, named(page, binding), table.takes, 'id');
  };

const DRIVEN: Record<string, ListDriver> = {
  'FinanceFeeChoiceController.schools': choices(
    'schools',
    'organizations',
    'schools',
  ),
  'FinanceFeeChoiceController.academicYears': choices(
    'academic-years',
    'academic_years',
    'academicYears',
  ),
  'FinanceFeeChoiceController.terms': choices('terms', 'terms', 'terms'),
  'FinanceFeeChoiceController.gradeLevels': choices(
    'grade-levels',
    'grade_levels',
    'gradeLevels',
  ),
  'FinanceFeeChoiceController.feeStructures': choices(
    'fee-structures',
    'fee_structures',
    'feeStructures',
  ),
  'FinanceWaiverController.list': waivers,
  'FinanceDisputeController.list': disputes,
  'FinanceFeeItemController.list': feeItems,
  'FinanceObligationBatchController.items': batchItems,
  'FinanceLedgerAllocationController.list': allocations,
  'FinanceLedgerCreditController.list': adjustments('credit'),
  'FinanceLedgerReversalController.list': adjustments('reversal'),
  'ProviderReconcileController.list': reconcile,
};
/** The one unpaged collection: per-currency totals over a capped group read. */
const AGGREGATES = ['FinanceLedgerReadModelController.reconciliation'];

// The fee-item list signs its keyset cursor with a purpose key derived from
// ENCRYPTION_KEY (G42); set here so the driven list does not depend on another
// spec file having set it in the same worker.
process.env.ENCRYPTION_KEY = 'feature-19-fr-002-list-cursor-root-0123456789';

describe('feature 19 BP-GLOBAL-AC-002 FR-002 finance-collection endpoint inputs', () => {
  it('feature 19 BP-GLOBAL-AC-002 FR-002: every finance-collection endpoint takes a bounded whitelisted DTO or piped id, unknown fields are refused before the handler without echo, enumerated inputs are closed IsIn/IsEnum vocabularies refused out of vocabulary by the real pipe, and every list is driven through its real service: capped at 100 with truthful completeness', async () => {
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
    expect(controllers.length).toBe(13);
    const { findings, routes, dtos } = await featureDtoFindings(controllers);
    expect(routes.length).toBe(37);
    expect(dtos.size).toBeGreaterThanOrEqual(30);
    // Census residue, closed below on the real service path: the per-currency
    // reconciliation aggregate (totals, not a record list) with its own
    // bounded group read and declared completeness. The waiver and dispute
    // list pages now publish typed schemas (FinanceWaiverPageDto,
    // FinanceDisputePageDto; INV-CONTRACT-023), so they are no longer residue.
    expect([...findings].sort()).toEqual(
      [
        'GET FinanceLedgerReadModelController.reconciliation reconciliation: page size is not capped at 100',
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
    const below = {
      ...tx,
      collection_settlements: {
        groupBy: groups(LEDGER_RECONCILIATION_GROUP_CAP - 1),
      },
    };
    expect(
      (await reconcileByCurrency(below as never, { tenantId: TENANT, scope }))
        .complete,
    ).toBe(true);

    // Every list handler of the three modules is driven; none is skipped.
    expect(listHandlers(controllers)).toEqual(
      [...Object.keys(DRIVEN), ...AGGREGATES].sort(),
    );
    for (const [name, drive] of Object.entries(DRIVEN))
      await proveListPaging(name, drive);

    // Every enumerated input is a closed vocabulary the real pipe enforces.
    const vocabulary = await vocabularyFindings(routes);
    expect(vocabulary.findings).toEqual([]);
    expect(vocabulary.probed).toEqual([
      'FinanceCollectionProviderReconcileListQueryDto.state',
      'FinanceDisputeListQueryDto.status',
      'FinanceDisputeResolveDto.outcome',
      'FinanceDuePolicyRecordDto.allowed_consequences',
      'FinanceFeeItemCreateDto.due_rule',
      'FinanceFeeItemListQueryDto.status',
      'FinanceFeeItemSupersedeDto.due_rule',
      'FinanceFeeItemTermsDto.due_rule',
      'FinanceLedgerAdjustmentDecisionDto.decision',
      'FinanceLedgerAdjustmentListQueryDto.status',
      'FinanceObligationItemListQueryDto.outcome',
      'FinanceWaiverDecisionDto.decision',
      'FinanceWaiverListQueryDto.status',
    ]);
  });
});
