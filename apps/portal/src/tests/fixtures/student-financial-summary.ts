export const summaryStudentId = '99999999-9999-4999-8999-999999999999';

export function summaryPayment(
  studentId = summaryStudentId,
  overrides: Record<string, unknown> = {},
) {
  return {
    id: '80000000-0000-4000-8000-000000000001',
    tenant_id: '22222222-2222-4222-8222-222222222222',
    student_id: studentId,
    invoice_id: null,
    amount: '50.00',
    currency: 'KES',
    payment_method: 'mpesa',
    payment_reference: 'PAY-1',
    payment_date: '2026-08-25T00:00:00.000Z',
    status: 'completed',
    invoices: null,
    ...overrides,
  };
}

export function summaryInvoice(
  studentId = summaryStudentId,
  overrides: Record<string, unknown> = {},
) {
  return {
    id: '70000000-0000-4000-8000-000000000001',
    tenant_id: '22222222-2222-4222-8222-222222222222',
    student_id: studentId,
    invoice_number: 'INV-1',
    term_id: null,
    total_amount: '10000.00',
    amount_paid: '7000.00',
    currency: 'KES',
    status: 'partial',
    due_date: '2026-08-31T00:00:00.000Z',
    terms: null,
    ...overrides,
  };
}

export function validStudentFinancialSummary(
  _studentId = summaryStudentId,
  options: {
    invoices?: unknown[];
    payments?: unknown[];
    totalInvoiced?: string | null;
    totalPaid?: string | null;
    balance?: string | null;
  } = {},
) {
  const invoices = options.invoices ?? [];
  const hasInvoices = invoices.length > 0;
  const totalInvoiced = options.totalInvoiced ?? (hasInvoices ? '10000.00' : null);
  const totalPaid = options.totalPaid ?? (hasInvoices ? '7000.00' : null);
  const balance = options.balance ?? (hasInvoices ? '3000.00' : null);
  return {
    invoices,
    payments: options.payments ?? [],
    summary: {
      totalInvoiced,
      totalPaid,
      balance,
      currencies: hasInvoices ? ['KES'] : [],
      byCurrency: hasInvoices
        ? [{
            currency: 'KES',
            totalInvoiced,
            totalPaid,
            totalOutstanding: balance,
          }]
        : [],
    },
  };
}
