import { findInvoiceListPage } from './invoice-list-page.helper';
import { Prisma } from '@prisma/client';

const TENANT = '00000000-0000-4000-8000-000000000001';
const STUDENT = '00000000-0000-4000-8000-000000000002';
const YEAR = '00000000-0000-4000-8000-000000000003';
const TERM = '00000000-0000-4000-8000-000000000004';
const INVOICE = '00000000-0000-4000-8000-000000000005';

const invoiceRow = (overrides: Record<string, unknown> = {}) => ({
  id: INVOICE,
  tenant_id: TENANT,
  student_id: STUDENT,
  academic_year_id: YEAR,
  term_id: TERM,
  invoice_number: 'INV-1',
  issue_date: new Date('2026-08-01T00:00:00.000Z'),
  due_date: new Date('2026-09-01T00:00:00.000Z'),
  subtotal: new Prisma.Decimal('10.00'),
  discount_amount: new Prisma.Decimal('0.30'),
  total_amount: new Prisma.Decimal('9.70'),
  amount_paid: new Prisma.Decimal('1.20'),
  balance: new Prisma.Decimal('8.50'),
  status: 'partial',
  notes: null,
  created_by: 'creator-1',
  created_at: new Date('2026-08-25T12:00:00.000Z'),
  updated_at: new Date('2026-08-25T13:00:00.000Z'),
  organization_id: null,
  issued_date: null,
  currency: 'KES',
  deleted_at: null,
  students: {
    id: STUDENT,
    tenant_id: TENANT,
    first_name: 'Ada',
    last_name: 'Lovelace',
    admission_number: 'A-1',
  },
  academic_years: { id: YEAR, tenant_id: TENANT, name: '2026' },
  terms: { id: TERM, tenant_id: TENANT, name: 'Term 1' },
  invoiceItems: [
    {
      id: 'item-1',
      tenant_id: TENANT,
      invoice_id: INVOICE,
      fee_structure_id: null,
      description: 'Tuition',
      quantity: 1,
      unit_price: new Prisma.Decimal('10.00'),
      amount: new Prisma.Decimal('10.00'),
      created_at: new Date('2026-08-25T12:00:00.000Z'),
      updated_at: null,
    },
  ],
  ...overrides,
});

describe('findInvoiceListPage relation identity', () => {
  const prisma = {
    profiles: { findUnique: jest.fn() },
    invoices: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    prisma.invoices.findMany.mockResolvedValue([invoiceRow()]);
    prisma.invoices.count.mockResolvedValue(1);
    // US-52.1 / FR-002: the snapshot as_of is read with `SELECT now()`.
    prisma.$queryRaw.mockImplementation((query: unknown) => {
      const text = Array.isArray(query)
        ? (query as string[]).join('')
        : String((query as { sql?: string }).sql ?? '');
      return Promise.resolve(
        text.includes('now()')
          ? [{ now: new Date('2026-11-10T12:00:00.000Z') }]
          : [{ generation: 'a'.repeat(32) }],
      );
    });
    prisma.$transaction.mockImplementation(
      (work: (tx: typeof prisma) => unknown) => work(prisma),
    );
  });

  it('projects relation ownership fields and strips them from the response', async () => {
    const page = await findInvoiceListPage(prisma as never, 'user-1', {});

    expect(page.data[0].students).toEqual({
      id: STUDENT,
      first_name: 'Ada',
      last_name: 'Lovelace',
      admission_number: 'A-1',
    });
    expect(page.data[0].terms).toEqual({ id: TERM, name: 'Term 1' });
    expect(page.data[0].academic_years).toEqual({ id: YEAR, name: '2026' });
    expect(page.data[0]).toMatchObject({
      subtotal: '10.00',
      discount_amount: '0.30',
      total_amount: '9.70',
      amount_paid: '1.20',
      balance: '8.50',
      invoiceItems: [
        expect.objectContaining({ unit_price: '10.00', amount: '10.00' }),
      ],
    });
    expect(prisma.invoices.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          students: {
            select: expect.objectContaining({ id: true, tenant_id: true }),
          },
          terms: {
            select: expect.objectContaining({ id: true, tenant_id: true }),
          },
          academic_years: {
            select: expect.objectContaining({ id: true, tenant_id: true }),
          },
        }),
      }),
    );
  });

  it.each([
    [
      'student',
      { students: { ...invoiceRow().students, tenant_id: 'tenant-b' } },
    ],
    [
      'academic year',
      {
        academic_years: {
          ...invoiceRow().academic_years,
          tenant_id: 'tenant-b',
        },
      },
    ],
    ['term', { terms: { ...invoiceRow().terms, tenant_id: 'tenant-b' } }],
    [
      'item',
      { invoiceItems: [{ id: 'item-poisoned', tenant_id: 'tenant-b' }] },
    ],
  ])(
    'fails closed on a poisoned cross-tenant %s relation',
    async (_name, poison) => {
      prisma.invoices.findMany.mockResolvedValueOnce([invoiceRow(poison)]);

      await expect(
        findInvoiceListPage(prisma as never, 'user-1', {}),
      ).rejects.toThrow(
        'Invoice list relation ownership could not be established',
      );
    },
  );

  it.each(['missing relation', 'cross-tenant relation'])(
    'fails before page/count for a beyond-limit %s in the base cohort',
    async () => {
      prisma.$queryRaw.mockResolvedValueOnce([
        { generation: 'a'.repeat(32), poisoned_relation: true },
      ]);

      await expect(
        findInvoiceListPage(prisma as never, 'user-1', {}),
      ).rejects.toThrow(
        'Invoice list relation ownership could not be established',
      );
      expect(prisma.invoices.findMany).not.toHaveBeenCalled();
      expect(prisma.invoices.count).not.toHaveBeenCalled();
    },
  );

  it('canonicalizes a legacy nullable item quantity to its schema default', async () => {
    const row = invoiceRow();
    prisma.invoices.findMany.mockResolvedValueOnce([
      {
        ...row,
        invoiceItems: [{ ...row.invoiceItems[0], quantity: null }],
      },
    ]);

    const page = await findInvoiceListPage(prisma as never, 'user-1', {});

    expect(page.data[0].invoiceItems[0].quantity).toBe(1);
  });
});
