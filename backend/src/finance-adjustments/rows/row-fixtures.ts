import type { FinanceAdjustmentsPrincipal } from '../finance-adjustments-admission.guard';
import {
  financeAdmissionSnapshot,
  financeFenceFixture,
} from '../finance-effect-fence.spec-helper';

export const TENANT = '11111111-1111-4111-8111-111111111111';
export const SCHOOL = '22222222-2222-4222-8222-222222222222';
export const OTHER_SCHOOL = '33333333-3333-4333-8333-333333333333';
export const PREPARER = '44444444-4444-4444-8444-444444444444';
export const APPROVER = '55555555-5555-4555-8555-555555555555';
export const STUDENT = '66666666-6666-4666-8666-666666666666';
export const PAYER = '77777777-7777-4777-8777-777777777777';
export const INTENT = '88888888-8888-4888-8888-888888888888';
export const INTENT_2 = '99999999-9999-4999-8999-999999999999';
export const SETTLEMENT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
export const CORRECTION = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
export const INVOICE = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

export function principal(
  overrides: Partial<FinanceAdjustmentsPrincipal> = {},
): FinanceAdjustmentsPrincipal {
  return {
    tenantId: TENANT,
    organizationId: SCHOOL,
    actorId: PREPARER,
    operationId: 'finance.settlement.record_manual',
    authoritySnapshot: financeAdmissionSnapshot({
      tenantId: overrides.tenantId ?? TENANT,
      actorId: overrides.actorId ?? PREPARER,
    }),
    ...overrides,
  };
}

type Fn = jest.Mock;
export type ModelMock = Record<
  | 'findFirst'
  | 'findMany'
  | 'create'
  | 'count'
  | 'groupBy'
  | 'aggregate'
  | 'updateMany',
  Fn
>;

const MODELS = [
  'ledger_settlements',
  'collection_settlements',
  'ledger_corrections',
  'ledger_allocations',
  'ledger_adjustments',
  'finance_waivers',
  'ledger_correction_decisions',
  'finance_approval_policies',
  'finance_approval_policy_approvals',
  'finance_collection_policies',
  'finance_plan_agreements',
  'finance_plan_events',
  'finance_exports',
  'aid_policies',
  'aid_applications',
  'aid_decisions',
  'aid_credits',
  'aid_appeals',
  'aid_appeal_decisions',
  'staff',
  'students',
  'student_guardians',
  'guardians',
  'invoices',
  'audit_logs',
  'user_roles',
  'authority_generations',
] as const;

export type PrismaMock = Record<(typeof MODELS)[number], ModelMock> & {
  $transaction: Fn;
  $queryRaw: Fn;
};

/** A Prisma double whose interactive transaction reuses the same mocks. */
export function prismaMock(): PrismaMock {
  const m = {} as PrismaMock;
  for (const name of MODELS) {
    m[name] = {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
      groupBy: jest.fn().mockResolvedValue([]),
      aggregate: jest.fn().mockResolvedValue({ _count: { _all: 0 }, _sum: {} }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    };
  }
  Object.assign(m, financeFenceFixture(principal()));
  m.staff.findMany.mockResolvedValue([
    {
      id: PREPARER,
      user_id: PREPARER,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      deleted_at: null,
      employment_status: 'active',
    },
  ]);
  m.$transaction = jest.fn((fn: (tx: PrismaMock) => unknown) => fn(m));
  return m;
}

export function settlementRow(overrides: Record<string, unknown> = {}) {
  return {
    id: SETTLEMENT,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    kind: 'cash',
    reference_namespace: 'cash_receipt',
    reference: 'RCPT-1',
    student_id: STUDENT,
    payer_ref: PAYER,
    captured_on: new Date('2026-11-10T00:00:00.000Z'),
    amount_minor: 150000n,
    currency: 'KES',
    custody_evidence_ref: 'till-1',
    custody_holder_id: PREPARER,
    proposed_obligation_id: null,
    recorded_by: PREPARER,
    intent_id: INTENT,
    request_digest: 'x',
    created_at: new Date('2026-11-10T08:00:00.000Z'),
    ...overrides,
  };
}

export function settlementDto(overrides: Record<string, unknown> = {}) {
  return {
    intent_id: INTENT,
    kind: 'cash' as const,
    reference_namespace: 'cash_receipt',
    reference: 'RCPT-1',
    student_id: STUDENT,
    payer_ref: PAYER,
    captured_on: '2026-11-10',
    amount: '1500.00',
    currency: 'KES',
    custody_evidence_ref: 'till-1',
    custody_holder_id: PREPARER,
    ...overrides,
  };
}
