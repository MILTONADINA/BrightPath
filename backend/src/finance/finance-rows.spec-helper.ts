import type { PrismaService } from '../prisma/prisma.service';
import { prismaPromise } from '../common/testing/prisma-sql.spec-helper';
import {
  Prisma,
  type idempotency_keys,
  type invoices,
  type payments,
} from '@prisma/client';

export function invoiceRow(over: Partial<invoices> = {}): invoices {
  return {
    id: 'inv-1',
    tenant_id: 't1',
    invoice_number: 'INV-1',
    student_id: 'stu-1',
    academic_year_id: 'year-1',
    term_id: null,
    issue_date: new Date(0),
    due_date: new Date(0),
    subtotal: new Prisma.Decimal(100),
    discount_amount: null,
    total_amount: new Prisma.Decimal(100),
    amount_paid: new Prisma.Decimal(0),
    balance: null,
    status: 'pending',
    notes: null,
    created_by: 'user-1',
    created_at: new Date(0),
    updated_at: new Date(0),
    organization_id: 'school-1',
    issued_date: null,
    currency: 'KES',
    deleted_at: null,
    fee_policy_version_id: null,
    ...over,
  };
}

export function paymentRow(over: Partial<payments> = {}): payments {
  return {
    id: 'p1',
    tenant_id: 't1',
    receipt_number: 'RCP-1',
    student_id: 'stu-1',
    invoice_id: null,
    guardian_id: null,
    amount: new Prisma.Decimal(100),
    payment_method: 'cash',
    payment_reference: null,
    phone_number: null,
    payment_date: new Date(0),
    processed_by: 'user-1',
    status: 'completed',
    notes: null,
    metadata: null,
    created_at: new Date(0),
    updated_at: new Date(0),
    currency: 'KES',
    organization_id: 'school-1',
    deleted_at: null,
    ...over,
  };
}
export function idempotencyRow(): idempotency_keys {
  return {
    key: 'credit-key',
    method: 'POST',
    path: '/finance/invoice-credit/inv-1',
    response: null,
    status_code: null,
    tenant_id: 't1',
    created_at: new Date(0),
    expires_at: new Date(60_000),
    catalogue_operation_id: null,
    intent_id: null,
    organization_id: null,
    semantic_digest: null,
    digest_version: null,
    state: null,
    effect_id: null,
    retain_until: null,
  };
}
/** Include the fluent relation surface of an invoice read, even when unused. */
export function invoiceResult(
  run: () => invoices | null,
): ReturnType<PrismaService['invoices']['findFirst']> {
  return Object.assign(prismaPromise(run), {
    academic_years: jest.fn(),
    users: jest.fn(),
    organizations: jest.fn(),
    students: jest.fn(),
    tenants: jest.fn(),
    terms: jest.fn(),
    payments: jest.fn(),
    creditNoteApplications: jest.fn(),
    invoiceItems: jest.fn(),
    paymentPlans: jest.fn(),
    fee_policy_versions: jest.fn(),
  });
}
