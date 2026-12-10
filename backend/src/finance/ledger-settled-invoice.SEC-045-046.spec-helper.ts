import { Prisma } from '@prisma/client';
import type { RequestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';

export const TENANT = '11111111-1111-4111-8111-111111111111';
export const SCHOOL = '22222222-2222-4222-8222-222222222222';
export const INVOICE = '33333333-3333-4333-8333-333333333333';
export const STUDENT = '44444444-4444-4444-8444-444444444444';
export const ACTOR = '55555555-5555-4555-8555-555555555555';
export const money = (value: string) => new Prisma.Decimal(value);

export function principal(): RequestAuthorizationSnapshot {
  return {
    kind: 'request',
    subjectId: ACTOR,
    tenantId: TENANT,
    leafSchoolId: SCHOOL,
    userActive: true,
    tenantActive: true,
    subscriptionActive: true,
    assurance: 'aal2',
    revoked: false,
    capabilities: new Set(),
    takenAt: new Date().toISOString(),
    sessionId: null,
    principalTenantId: TENANT,
    profile: {
      found: true,
      status: 'active',
      tenantId: TENANT,
      organizationId: SCHOOL,
      mustChangePassword: false,
      updatedAtMs: null,
    },
    tenantState: {
      found: true,
      status: 'active',
      isActive: true,
      inactive: false,
    },
    roleRows: [{ role: 'finance', organization_id: SCHOOL }],
    mfa: {
      requireMfa: false,
      factor: null,
      sessionProven: true,
      hasVerifiedFactor: true,
    },
    sessionRevoked: false,
  };
}

/** State-bearing ledger facts; cancellation is not pre-programmed to conflict. */
export function invoiceStore() {
  const invoice = {
    id: INVOICE,
    tenant_id: TENANT,
    student_id: STUDENT,
    organization_id: SCHOOL,
    invoice_number: 'INV-ATTACK',
    status: 'pending',
    total_amount: money('100'),
    subtotal: money('100'),
    discount_amount: money('0'),
    amount_paid: money('0'),
    balance: money('100'),
    currency: 'KES',
    deleted_at: null,
    due_date: new Date('2026-01-01'),
    students: {
      id: STUDENT,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      first_name: 'Test',
      last_name: 'Learner',
      admission_number: 'A1',
    },
    term_id: null,
    academic_year_id: 'year',
    terms: null,
    academic_years: { id: 'year', tenant_id: TENANT, name: 'Year' },
    invoiceItems: [],
    payments: [],
  };
  const facts = [
    {
      obligation_id: INVOICE,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      kind: 'allocate',
      amount: money('100'),
      currency: 'KES',
    },
  ];
  const invoices = {
    findFirst: jest.fn(() => invoice),
    findMany: jest.fn(() => [invoice]),
    count: jest.fn(() => 1),
    groupBy: jest.fn(() => [
      {
        status: invoice.status,
        currency: 'KES',
        _sum: {
          total_amount: invoice.total_amount,
          amount_paid: invoice.amount_paid,
        },
        _count: { _all: 1 },
      },
    ]),
    aggregate: jest.fn(() => ({
      _sum: {
        total_amount: invoice.total_amount,
        amount_paid: invoice.amount_paid,
      },
    })),
    updateMany: jest.fn(
      (args: {
        where: {
          status?: string | { in: string[] };
          amount_paid?: Prisma.Decimal.Value | null;
        };
        data: { status?: string };
      }) => {
        const matches =
          (!args.where.status ||
            (typeof args.where.status === 'string'
              ? args.where.status === invoice.status
              : args.where.status.in.includes(invoice.status))) &&
          (args.where.amount_paid === undefined ||
            invoice.amount_paid.eq(args.where.amount_paid ?? 0));
        if (matches && args.data.status) invoice.status = args.data.status;
        return { count: matches ? 1 : 0 };
      },
    ),
  };
  const tx = {
    invoices,
    profiles: { findUnique: jest.fn(() => ({ tenant_id: TENANT })) },
    tenants: {
      findUnique: jest.fn(() => ({ currency: 'KES', timezone: 'UTC' })),
    },
    payments: { findMany: jest.fn(() => []) },
    audit_logs: { create: jest.fn(() => ({ id: 'audit' })) },
    $queryRaw: jest.fn((sql: Prisma.Sql) => {
      const net = facts.reduce(
        (sum, fact) =>
          sum.plus(
            fact.kind === 'allocate' ? fact.amount : fact.amount.negated(),
          ),
        money('0'),
      );
      const paid = invoice.amount_paid.plus(net);
      if (sql.text.includes('AS legacy_status'))
        return net.isZero()
          ? []
          : [
              {
                legacy_status: invoice.status,
                status: paid.eq(invoice.total_amount) ? 'paid' : 'partial',
                currency: invoice.currency,
                total_amount: invoice.total_amount,
                legacy_paid: invoice.amount_paid,
                paid,
                count: 1,
              },
            ];
      if (sql.text.includes('AS paid_delta'))
        return [
          {
            paid_delta: net,
            settled_count: paid.eq(invoice.total_amount) ? 1 : 0,
          },
        ];
      if (sql.text.includes('AS net_allocated')) {
        return [{ obligation_id: INVOICE, net_allocated: net }];
      }
      if (sql.text.includes('AS generation'))
        return [{ generation: 'a'.repeat(32), poisoned_relation: false }];
      if (sql.text.includes('locked_invoice AS MATERIALIZED'))
        return [{ invoices: 1n }];
      return [];
    }),
  };
  return {
    invoice,
    facts,
    tx,
    prisma: {
      ...tx,
      $transaction: jest.fn(<T>(fn: (client: typeof tx) => Promise<T>) =>
        fn(tx),
      ),
    },
  };
}
