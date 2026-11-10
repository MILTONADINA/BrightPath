import { Prisma } from '@prisma/client';
import { findInvoiceListPage } from './invoice-list-page.helper';

/**
 * US-52.1 / FR-001 / FR-002: the invoice list counts and totals are scoped
 * inside the query (same `where` for rows and count), the cohort total is
 * labelled with its snapshot as_of and scope digest, and a page size is
 * labelled page_count, never as the cohort total.
 */
const TENANT = '00000000-0000-4000-8000-000000000001';
const AS_OF = '2026-11-10T12:00:00.000Z';
const SCHOOL_A = '00000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '00000000-0000-4000-8000-00000000000b';

const invoiceRow = (id: string) => ({
  id,
  tenant_id: TENANT,
  student_id: 'student-1',
  academic_year_id: 'year-1',
  term_id: 'term-1',
  invoice_number: `INV-${id}`,
  issue_date: new Date('2026-08-01T00:00:00.000Z'),
  due_date: new Date('2026-09-01T00:00:00.000Z'),
  subtotal: new Prisma.Decimal('10.00'),
  discount_amount: null,
  total_amount: new Prisma.Decimal('10.00'),
  amount_paid: null,
  balance: null,
  status: 'issued',
  notes: null,
  created_by: 'creator-1',
  created_at: new Date('2026-08-25T12:00:00.000Z'),
  updated_at: new Date('2026-08-25T13:00:00.000Z'),
  organization_id: SCHOOL_A,
  issued_date: null,
  currency: 'KES',
  deleted_at: null,
  students: {
    id: 'student-1',
    tenant_id: TENANT,
    first_name: 'Ada',
    last_name: 'Lovelace',
    admission_number: 'A-1',
  },
  academic_years: { id: 'year-1', tenant_id: TENANT, name: '2026' },
  terms: { id: 'term-1', tenant_id: TENANT, name: 'Term 1' },
  invoiceItems: [],
});

describe('US-52.1 FR-002 invoice list totals', () => {
  const prisma = {
    profiles: { findUnique: jest.fn() },
    invoices: { findFirst: jest.fn(), findMany: jest.fn(), count: jest.fn() },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    prisma.$queryRaw.mockImplementation((query: unknown) => {
      const text = Array.isArray(query)
        ? (query as string[]).join('')
        : String((query as { sql?: string }).sql ?? '');
      return Promise.resolve(
        text.includes('now()')
          ? [{ now: new Date(AS_OF) }]
          : [{ generation: 'a'.repeat(32) }],
      );
    });
    prisma.$transaction.mockImplementation(
      (work: (tx: typeof prisma) => unknown) => work(prisma),
    );
  });

  it('US-52.1 FR-001 scopes the rows and the count with the same where, before page and count', async () => {
    prisma.invoices.findMany.mockResolvedValueOnce([invoiceRow('i-1')]);
    prisma.invoices.count.mockResolvedValueOnce(1);

    await findInvoiceListPage(prisma as never, 'user-1', {}, undefined, {
      tenantWide: false,
      organizationIds: [SCHOOL_A],
    });

    const rowsWhere = prisma.invoices.findMany.mock.calls[0][0].where;
    const countWhere = prisma.invoices.count.mock.calls[0][0].where;
    expect(countWhere).toEqual(rowsWhere);
    expect(rowsWhere).toMatchObject({ tenant_id: TENANT, deleted_at: null });
    expect(JSON.stringify(rowsWhere)).toContain(SCHOOL_A);
    expect(JSON.stringify(rowsWhere)).not.toContain(SCHOOL_B);
  });

  it('US-52.1 FR-002 labels page_count as the page and cohort_total as the snapshot count with as_of and scope', async () => {
    prisma.invoices.findMany.mockResolvedValueOnce([
      invoiceRow('i-1'),
      invoiceRow('i-2'),
      invoiceRow('i-3'),
    ]);
    prisma.invoices.count.mockResolvedValueOnce(3);

    const page = await findInvoiceListPage(
      prisma as never,
      'user-1',
      {},
      { limit: 2 },
      { tenantWide: false, organizationIds: [SCHOOL_A] },
    );

    expect(page.data).toHaveLength(2);
    expect(page.meta).toMatchObject({
      total: 3,
      cohort_total: 3,
      page_count: 2,
      completeness: 'SNAPSHOT',
      as_of: AS_OF,
      hasMore: true,
    });
    expect(page.meta.scope_digest).toMatch(/^[a-f0-9]{64}$/);
  });

  it('US-52.1 FR-002 gives a different scope digest for a different authorized school set', async () => {
    prisma.invoices.findMany.mockResolvedValue([]);
    prisma.invoices.count.mockResolvedValue(0);

    const a = await findInvoiceListPage(
      prisma as never,
      'user-1',
      {},
      undefined,
      {
        tenantWide: false,
        organizationIds: [SCHOOL_A],
      },
    );
    const b = await findInvoiceListPage(
      prisma as never,
      'user-1',
      {},
      undefined,
      {
        tenantWide: false,
        organizationIds: [SCHOOL_B],
      },
    );

    expect(a.meta.scope_digest).not.toEqual(b.meta.scope_digest);
    expect(a.meta.cohort_total).toBe(0);
    expect(b.meta.cohort_total).toBe(0);
  });
});
