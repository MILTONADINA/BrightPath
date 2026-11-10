import { findPaymentsList } from './payments-list-page.helper';

/**
 * US-52.1 / FR-002 (BP-BLUEPRINT-0395-001): a payments page carries a page
 * count and an authoritative cohort total from one snapshot, and the scoped
 * predicate is inside the query that produces both.
 */

const generation = 'b'.repeat(32);
const dbNow = '2026-11-10T15:00:00.000Z';
const digestOf = (meta: object): unknown => Reflect.get(meta, 'scope_digest');

const row = (id: string) => ({
  id,
  created_at: new Date('2026-08-01T00:00:00Z'),
  tenant_id: 'tenant-a',
  student_id: '00000000-0000-4000-8000-000000000500',
  invoice_id: null,
  invoices: null,
  students: {
    id: '00000000-0000-4000-8000-000000000500',
    tenant_id: 'tenant-a',
    first_name: 'Ada',
    last_name: 'Lovelace',
    admission_number: 'A-1',
  },
});

const sqlText = (query: unknown): string =>
  Array.isArray(query)
    ? query.join('')
    : String(Reflect.get(query as object, 'sql'));

describe('US-52.1 FR-002 payments list totals', () => {
  const prisma = {
    profiles: { findUnique: jest.fn() },
    payments: {
      findMany: jest.fn(),
      count: jest.fn(),
      findFirst: jest.fn(),
    },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-a' });
    prisma.payments.count.mockResolvedValue(3);
    prisma.$queryRaw.mockImplementation((query: unknown) =>
      sqlText(query).includes('now()')
        ? [{ now: new Date(dbNow) }]
        : [{ generation }],
    );
    prisma.$transaction.mockImplementation((work: (tx: unknown) => unknown) =>
      work(prisma),
    );
  });

  it('labels the page count apart from the snapshot cohort total with as_of and scope', async () => {
    prisma.payments.findMany.mockResolvedValue([
      row('00000000-0000-4000-8000-000000000003'),
      row('00000000-0000-4000-8000-000000000002'),
      row('00000000-0000-4000-8000-000000000001'),
    ]);

    const result = await findPaymentsList(prisma as never, 'user-a', {
      limit: 2,
    });

    expect(result.data).toHaveLength(2);
    expect(result.meta).toMatchObject({
      page_count: 2,
      cohort_total: 3,
      total: 3,
      completeness: 'SNAPSHOT',
      as_of: dbNow,
      hasMore: true,
    });
    expect(digestOf(result.meta)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('counts only rows inside the actor school scope (no inaccessible rows in items or total)', async () => {
    prisma.payments.findMany.mockResolvedValue([]);
    prisma.payments.count.mockResolvedValue(0);

    await findPaymentsList(
      prisma as never,
      'user-a',
      { limit: 100 },
      {
        tenantWide: false,
        organizationIds: ['11111111-1111-4111-8111-111111111111'],
      },
    );

    const findArgs = prisma.payments.findMany.mock.calls[0][0];
    const countArgs = prisma.payments.count.mock.calls[0][0];
    // The scope predicate is part of the WHERE used for BOTH rows and count,
    // so the total is computed over the same accessible set as the items.
    expect(findArgs.where).toEqual(countArgs.where);
    expect(JSON.stringify(findArgs.where)).toContain(
      '11111111-1111-4111-8111-111111111111',
    );
  });

  it('gives a school-scoped and a tenant-wide actor different scope digests', async () => {
    prisma.payments.findMany.mockResolvedValue([]);
    prisma.payments.count.mockResolvedValue(0);

    const scoped = await findPaymentsList(
      prisma as never,
      'user-a',
      { limit: 100 },
      { tenantWide: false, organizationIds: ['school-1'] },
    );
    const tenantWide = await findPaymentsList(
      prisma as never,
      'user-a',
      { limit: 100 },
      { tenantWide: true, organizationIds: [] },
    );

    expect(digestOf(scoped.meta)).not.toBe(digestOf(tenantWide.meta));
  });
});
