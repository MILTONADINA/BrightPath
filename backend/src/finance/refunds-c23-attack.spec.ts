import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { FinanceRefundsLedgerService } from '../finance-adjustments/finance-refunds-ledger.service';
import {
  APPROVER,
  OTHER_SCHOOL,
  PREPARER,
  SCHOOL,
  SETTLEMENT,
  STUDENT,
  TENANT,
  ledgerStore,
} from '../finance-collection/ledger/ledger.spec-helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { FinanceRefundsController } from './finance-refunds.controller';
import { FinanceRefundsWorkflowController } from './finance-refunds-workflow.controller';
import type { LegacyRefundRequestDto } from './dto/legacy-refund-request.dto';
import type { LegacyRefundCapabilityId } from './legacy-refund-delegation.helper';
import {
  LEGACY_REFUND_CAPABILITY,
  LegacyRefundDelegationService,
} from './legacy-refund-delegation.service';
import { RefundsQueryService } from './refunds-query.service';
import { RefundsService } from './refunds.service';
import { RefundsWorkflowService } from './refunds-workflow.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * C23 attack proofs (IFE-05..IFE-08) against the REAL refund controllers, the
 * REAL legacy delegation and the REAL ledger refund service over the in-memory
 * ledger store. Each test performs the hostile call and asserts the secure
 * outcome. Principals and data are synthetic.
 */

const PAYMENT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const OTHER_PAYMENT = 'cccccccc-cccc-4ccc-8ccc-dddddddddddd';
const OTHER_SETTLEMENT = '77777777-7777-4777-8777-799999999999';
const OTHER_TENANT = '19999999-1111-4111-8111-111111111111';
/** One ADMIN who holds BOTH the request and the approve capability (IFE-07). */
const ADMIN = PREPARER;

const caller = (sub: string, tenant = TENANT): RoleScopedRequest => ({
  user: { sub, tenant_id: tenant },
});

type Grants = Record<string, { request?: string[]; approve?: string[] }>;

async function build(grants: Grants) {
  const store = ledgerStore();
  const caps = {
    organizationsWith: jest.fn(
      async (
        _tenantId: string,
        actorId: string,
        capability: LegacyRefundCapabilityId,
      ) => {
        const g = grants[actorId] ?? {};
        return capability === 'finance.refund.request'
          ? (g.request ?? [])
          : (g.approve ?? []);
      },
    ),
  };
  // Real services wired by Nest DI over the in-memory ledger store.
  const moduleRef = await Test.createTestingModule({
    providers: [
      FinanceRefundsLedgerService,
      LegacyRefundDelegationService,
      RefundsService,
      RefundsQueryService,
      RefundsWorkflowService,
      { provide: PrismaService, useValue: store.prisma },
      { provide: LEGACY_REFUND_CAPABILITY, useValue: caps },
    ],
  }).compile();
  const ledger = moduleRef.get(FinanceRefundsLedgerService);
  const delegation = moduleRef.get(LegacyRefundDelegationService);
  const refunds = new FinanceRefundsController(
    moduleRef.get(RefundsService),
    delegation,
  );
  const workflow = new FinanceRefundsWorkflowController(delegation);
  return { store, ledger, refunds, workflow };
}

function seed(store: ReturnType<typeof ledgerStore>, amount = '1000.00') {
  store.seedPayment({ id: PAYMENT, amount, payment_method: 'cash' });
  store.seedSettlement({ amount, source_payment_id: PAYMENT });
}

/** A second school's paid settlement in the same tenant. */
function seedOtherSchool(store: ReturnType<typeof ledgerStore>) {
  store.seedPayment({
    id: OTHER_PAYMENT,
    amount: '500.00',
    payment_method: 'cash',
    students: { organization_id: OTHER_SCHOOL },
  });
  store.seedSettlement({
    id: OTHER_SETTLEMENT,
    amount: '500.00',
    organization_id: OTHER_SCHOOL,
    source_payment_id: OTHER_PAYMENT,
  });
}

const key = (n: number, payment = PAYMENT) =>
  `refund:${payment}:operation-${n}`;

function body(
  overrides: Partial<LegacyRefundRequestDto> = {},
): LegacyRefundRequestDto {
  return {
    payment_id: PAYMENT,
    amount: '120.00',
    reason: 'Guardian overpaid the term two fee',
    custody_evidence_ref: 'cash-voucher-17',
    ...overrides,
  };
}

async function codeOf(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
  } catch (error) {
    if (error instanceof DomainException) return error.code;
    if (error instanceof Error) return error.constructor.name;
    return 'unknown';
  }
  return 'resolved';
}

const totalRefunded = (rows: Array<Record<string, unknown>>) =>
  rows
    .filter(
      (r) =>
        r.kind === 'refund' &&
        r.settlement_id === SETTLEMENT &&
        (r.status === 'requested' || r.status === 'applied'),
    )
    .reduce(
      (acc, r) => acc.plus(r.amount as Prisma.Decimal),
      new Prisma.Decimal(0),
    );

describe('C23 H1 IFE-07 separation of duty on refunds', () => {
  const grants: Grants = {
    [ADMIN]: { request: [SCHOOL], approve: [SCHOOL] },
    [APPROVER]: { approve: [SCHOOL] },
  };

  it('IFE-07: an ADMIN who requested a refund cannot approve it through the workflow route; a different decider can', async () => {
    const { store, refunds, workflow } = await build(grants);
    seed(store);
    const requested = await refunds.createRefund(caller(ADMIN), body(), key(1));
    expect(
      await codeOf(() => workflow.approveRefund(caller(ADMIN), requested.id)),
    ).toBe(ErrorCode.FINANCE_SEPARATION_OF_DUTIES);
    const [row] = store.tx.ledger_adjustments.rows;
    expect(row.status).toBe('requested');
    expect(row.approved_by ?? null).toBeNull();
    expect(store.tx.ledger_allocations.rows).toHaveLength(0);

    const applied = await workflow.approveRefund(
      caller(APPROVER),
      requested.id,
    );
    expect(applied).toMatchObject({ status: 'applied', approved_by: APPROVER });
  });

  it('IFE-07: the requester cannot self-approve through the ledger operation directly, nor via the /process route', async () => {
    const { store, refunds, workflow, ledger } = await build(grants);
    seed(store);
    const requested = await refunds.createRefund(caller(ADMIN), body(), key(1));
    const scope: ActorOrganizationScope = {
      tenantWide: false,
      organizationIds: [SCHOOL],
    };
    expect(
      await codeOf(() =>
        ledger.decide(requested.id, TENANT, scope, ADMIN, {
          intent_id: '13131313-1313-4131-8131-000000000077',
          decision: 'apply',
        }),
      ),
    ).toBe(ErrorCode.FINANCE_SEPARATION_OF_DUTIES);
    // /process is a read of an applied fact; it never performs the transition.
    expect(
      await codeOf(() => workflow.processRefund(caller(ADMIN), requested.id)),
    ).toBe('ConflictException');
    expect(store.tx.ledger_adjustments.rows[0].status).toBe('requested');
  });
});

describe('C23 H2 IFE-05 total refunded never exceeds what was paid', () => {
  const grants: Grants = {
    [PREPARER]: { request: [SCHOOL] },
    [APPROVER]: { approve: [SCHOOL] },
  };

  it('IFE-05: a second serial measured refund past the paid amount is refused and nothing is recorded', async () => {
    const { store, refunds } = await build(grants);
    seed(store);
    await refunds.createRefund(
      caller(PREPARER),
      body({ amount: '600.00' }),
      key(1),
    );
    expect(
      await codeOf(() =>
        refunds.createRefund(
          caller(PREPARER),
          body({ amount: '600.00' }),
          key(2),
        ),
      ),
    ).toBe(ErrorCode.FINANCE_HEADROOM_EXCEEDED);
    expect(store.tx.ledger_adjustments.rows).toHaveLength(1);
    expect(totalRefunded(store.tx.ledger_adjustments.rows).lte('1000.00')).toBe(
      true,
    );
  });

  it('IFE-05: after an applied partial refund, /full spends only the remainder and any further refund is refused', async () => {
    const { store, refunds, workflow } = await build(grants);
    seed(store);
    const first = await refunds.createRefund(
      caller(PREPARER),
      body({ amount: '600.00' }),
      key(1),
    );
    await workflow.approveRefund(caller(APPROVER), first.id);
    const full = await refunds.createFullRefund(
      caller(PREPARER),
      {
        payment_id: PAYMENT,
        reason: 'Guardian withdrew',
        custody_evidence_ref: 'cash-voucher-18',
      },
      key(2),
    );
    expect(full.amount).toBe('400.00');
    expect(
      await codeOf(() =>
        refunds.createRefund(
          caller(PREPARER),
          body({ amount: '0.01' }),
          key(3),
        ),
      ),
    ).toBe(ErrorCode.FINANCE_HEADROOM_EXCEEDED);
    expect(totalRefunded(store.tx.ledger_adjustments.rows).toFixed(2)).toBe(
      '1000.00',
    );
  });

  it.each(['reversal', 'refund'])(
    'IFE-05: approval re-checks headroom after an intervening applied %s consumes it, with no writes',
    async (kind) => {
      const { store, refunds, workflow } = await build(grants);
      seed(store);
      const requested = await refunds.createRefund(
        caller(PREPARER),
        body({ amount: '700.00' }),
        key(1),
      );
      expect(requested).toMatchObject({
        amount: '700.00',
        status: 'requested',
      });

      // Inject a hostile intervening committed fact, bypassing request-time
      // reservation checks so only the approval-time guard can refuse it.
      await store.tx.ledger_adjustments.create({
        data: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          settlement_id: SETTLEMENT,
          student_id: STUDENT,
          kind,
          status: 'applied',
          amount: new Prisma.Decimal('400.00'),
          currency: 'KES',
          intent_id: `intervening-${kind}`,
        },
      });
      expect(
        new Prisma.Decimal('1000.00').minus('400.00').lt(requested.amount),
      ).toBe(true);
      const before = store.tx.ledger_adjustments.rows.map((row) => ({
        ...row,
      }));
      store.tx.ledger_adjustments.create.mockClear();
      store.audit.create.mockClear();

      await expect(
        workflow.approveRefund(caller(APPROVER), requested.id),
      ).rejects.toMatchObject({
        constructor: DomainException,
        code: ErrorCode.FINANCE_HEADROOM_EXCEEDED,
        message:
          'The amount exceeds the remaining headroom of the source record',
      });
      expect(store.tx.ledger_adjustments.rows).toEqual(before);
      expect(store.tx.ledger_adjustments.rows[0]).toMatchObject({
        status: 'requested',
        version: requested.version,
        decision_intent_id: null,
        decision_digest: null,
      });
      expect(
        store.tx.ledger_adjustments.rows[0].approved_by ?? null,
      ).toBeNull();
      expect(store.tx.ledger_adjustments.create).not.toHaveBeenCalled();
      expect(store.tx.ledger_adjustments.updateMany).not.toHaveBeenCalled();
      expect(store.tx.ledger_allocations.rows).toHaveLength(0);
      expect(store.tx.ledger_allocations.create).not.toHaveBeenCalled();
      expect(store.audit.create).not.toHaveBeenCalled();
    },
  );

  it('IFE-05: a rejected request cannot be approved after another refund consumes the paid amount', async () => {
    const { store, refunds, workflow } = await build(grants);
    seed(store);
    const a = await refunds.createRefund(
      caller(PREPARER),
      body({ amount: '700.00' }),
      key(1),
    );
    await workflow.rejectRefund(caller(APPROVER), a.id);
    const b = await refunds.createRefund(
      caller(PREPARER),
      body({ amount: '1000.00', reason: 'Full term withdrawal' }),
      key(2),
    );
    await workflow.approveRefund(caller(APPROVER), b.id);
    // The rejected request can never be re-decided into an applied refund.
    expect(
      await codeOf(() => workflow.approveRefund(caller(APPROVER), a.id)),
    ).toBe('ConflictException');
    expect(totalRefunded(store.tx.ledger_adjustments.rows).toFixed(2)).toBe(
      '1000.00',
    );
  });
});

describe('C23 H3 IFE-06 the refund key is bound to its payment and request', () => {
  const grants: Grants = { [PREPARER]: { request: [SCHOOL] } };

  it('IFE-06: a key bound to payment A is refused for payment B before any read or write', async () => {
    const { store, refunds } = await build(grants);
    seed(store);
    expect(
      await codeOf(() =>
        refunds.createRefund(
          caller(PREPARER),
          body({ payment_id: OTHER_PAYMENT }),
          key(1, PAYMENT),
        ),
      ),
    ).toBe(BadRequestException.name);
    expect(store.tx.collection_settlements.findFirst).not.toHaveBeenCalled();
    expect(store.tx.ledger_adjustments.rows).toHaveLength(0);
  });

  it('IFE-06: the same key and body replays the one fact; the same key with a changed body is refused 409', async () => {
    const { store, refunds } = await build(grants);
    seed(store);
    const first = await refunds.createRefund(caller(PREPARER), body(), key(1));
    const replay = await refunds.createRefund(caller(PREPARER), body(), key(1));
    expect(replay.id).toBe(first.id);
    expect(store.tx.ledger_adjustments.rows).toHaveLength(1);
    let caught: unknown;
    try {
      await refunds.createRefund(
        caller(PREPARER),
        body({ reason: 'A different refund under the same key' }),
        key(1),
      );
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(DomainException);
    expect((caught as DomainException).code).toBe(
      ErrorCode.FINANCE_INTENT_REUSED,
    );
    expect((caught as DomainException).getStatus()).toBe(409);
    expect(store.tx.ledger_adjustments.rows).toHaveLength(1);
  });
});

describe('C23 H4 IFE-08 cross-school and cross-tenant refunds', () => {
  const grants: Grants = {
    [PREPARER]: { request: [SCHOOL] },
    [APPROVER]: { approve: [SCHOOL] },
    'b0000000-0000-4000-8000-000000000001': {
      request: [OTHER_SCHOOL],
      approve: [OTHER_SCHOOL],
    },
  };
  const OTHER_REQUESTER = 'b0000000-0000-4000-8000-000000000001';
  const OTHER_APPROVER = 'b0000000-0000-4000-8000-000000000002';

  it('IFE-08: a school-A actor cannot refund a school-B payment; the refusal equals an unknown payment and nothing is written', async () => {
    const { store, refunds } = await build(grants);
    seed(store);
    seedOtherSchool(store);
    const foreign = await codeOf(() =>
      refunds.createRefund(
        caller(PREPARER),
        body({ payment_id: OTHER_PAYMENT, amount: '10.00' }),
        key(1, OTHER_PAYMENT),
      ),
    );
    const unknown = await codeOf(() =>
      refunds.createRefund(
        caller(PREPARER),
        body({
          payment_id: 'cccccccc-cccc-4ccc-8ccc-000000000404',
          amount: '10.00',
        }),
        key(1, 'cccccccc-cccc-4ccc-8ccc-000000000404'),
      ),
    );
    expect(foreign).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect(foreign).toBe(unknown);
    expect(store.tx.ledger_adjustments.rows).toHaveLength(0);
  });

  it('IFE-08: a caller of another tenant cannot refund this tenant payment', async () => {
    const { store, refunds } = await build(grants);
    seed(store);
    expect(
      await codeOf(() =>
        refunds.createRefund(
          caller(PREPARER, OTHER_TENANT),
          body({ amount: '10.00' }),
          key(1),
        ),
      ),
    ).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect(store.tx.ledger_adjustments.rows).toHaveLength(0);
  });

  it('IFE-08: a school-A decider cannot approve, reject or confirm a school-B refund (not found, no write)', async () => {
    const { store, refunds, workflow } = await build({
      ...grants,
      [OTHER_APPROVER]: { approve: [OTHER_SCHOOL] },
    });
    seedOtherSchool(store);
    const foreign = await refunds.createRefund(
      caller(OTHER_REQUESTER),
      body({ payment_id: OTHER_PAYMENT, amount: '50.00' }),
      key(1, OTHER_PAYMENT),
    );
    for (const run of [
      () => workflow.approveRefund(caller(APPROVER), foreign.id),
      () => workflow.rejectRefund(caller(APPROVER), foreign.id),
      () => workflow.processRefund(caller(APPROVER), foreign.id),
    ]) {
      expect(await codeOf(run)).toBe(NotFoundException.name);
    }
    expect(store.tx.ledger_adjustments.rows[0]).toMatchObject({
      status: 'requested',
      organization_id: OTHER_SCHOOL,
    });
    expect(store.audit.create).toHaveBeenCalledTimes(1);
  });
});

/**
 * GET /finance/refunds/:id over a fake Prisma that EVALUATES the real `where`
 * (AND / OR / relation `is` / `none` / `in` / `not` / equality) against a
 * coherent relation graph, so a dropped school or tenant predicate leaks.
 */
type Node = Record<string, unknown>;

function evalWhere(row: Node | null | undefined, where: unknown): boolean {
  if (!row) return false;
  if (where === null || typeof where !== 'object') return true;
  return Object.entries(where as Node).every(([k, cond]) => {
    if (cond === undefined) return true;
    if (k === 'AND') return (cond as unknown[]).every((w) => evalWhere(row, w));
    if (k === 'OR') return (cond as unknown[]).some((w) => evalWhere(row, w));
    const value = row[k];
    if (cond === null) return value === null || value === undefined;
    if (typeof cond !== 'object') return value === cond;
    const c = cond as Node;
    if ('is' in c) return evalWhere(value as Node, c.is);
    if ('none' in c)
      return !((value as Node[] | undefined) ?? []).some((v) =>
        evalWhere(v, c.none),
      );
    if ('in' in c) return (c.in as unknown[]).includes(value);
    if ('not' in c) return value !== c.not;
    return evalWhere(value as Node, c);
  });
}

function student(tenant: string, school: string): Node {
  return {
    tenant_id: tenant,
    organization_id: school,
    organizations: { tenant_id: tenant },
    profile_id: null,
  };
}

function refundRow(id: string, tenant: string, school: string): Node {
  const s = student(tenant, school);
  return {
    id,
    tenant_id: tenant,
    deleted_at: null,
    student_id: STUDENT,
    status: 'pending',
    students: s,
    payments: {
      tenant_id: tenant,
      student_id: STUDENT,
      students: s,
      organization_id: null,
      guardian_id: null,
      invoice_id: null,
    },
  };
}

async function queryService(rows: Node[]) {
  const tx = {
    $queryRaw: jest.fn(async () => [{ poisoned: false }]),
    refunds: {
      findFirst: jest.fn(
        async ({ where }: { where: unknown }) =>
          rows.find((r) => evalWhere(r, where)) ?? null,
      ),
    },
  };
  const prisma = {
    $transaction: jest.fn(async (fn: (t: typeof tx) => Promise<unknown>) =>
      fn(tx),
    ),
  };
  const moduleRef = await Test.createTestingModule({
    providers: [
      RefundsQueryService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return moduleRef.get(RefundsQueryService);
}

describe('C23 H4 IFE-08 GET /finance/refunds/:id is scoped to tenant and school', () => {
  const OWN = 'dddddddd-dddd-4ddd-8ddd-000000000001';
  const SCHOOL_B = 'dddddddd-dddd-4ddd-8ddd-000000000002';
  const TENANT_B = 'dddddddd-dddd-4ddd-8ddd-000000000003';
  const rows = [
    refundRow(OWN, TENANT, SCHOOL),
    refundRow(SCHOOL_B, TENANT, OTHER_SCHOOL),
    refundRow(TENANT_B, OTHER_TENANT, SCHOOL),
  ];
  const schoolA: ActorOrganizationScope = {
    tenantWide: false,
    organizationIds: [SCHOOL],
  };

  it('IFE-08: a school-A reader sees its own refund', async () => {
    const svc = await queryService(rows);
    await expect(svc.findOne(OWN, TENANT, schoolA)).resolves.toMatchObject({
      id: OWN,
    });
  });

  it('IFE-08: a school-A reader gets the same not-found for a school-B refund, another tenant refund and an unknown id', async () => {
    const svc = await queryService(rows);
    for (const id of [
      SCHOOL_B,
      TENANT_B,
      'dddddddd-dddd-4ddd-8ddd-000000000404',
    ]) {
      await expect(svc.findOne(id, TENANT, schoolA)).rejects.toThrow(
        new NotFoundException('Refund not found'),
      );
    }
  });
});
