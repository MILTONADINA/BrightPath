import { PrismaService } from '../prisma/prisma.service';
import { InvoicesService } from '../finance/invoices.service';
import { FinancialFeesService } from './financial-fees.service';

// These state-machine fixtures use exact whole currency units after the
// service boundary has converted Prisma Decimal values.
type ExactFixtureMoney = number;

type InvoiceRow = {
  id: string;
  tenant_id: string;
  student_id: string;
  total_amount: number; // justified: test fixture shape, not a stored column
  due_date: Date;
  status: string;
  deleted_at: Date | null;
  created_at: Date;
  invoiceItems: Array<{
    description: string;
    fee_structure_id: string | null;
    amount: ExactFixtureMoney;
  }>;
};

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('keyless invoice create serialization', () => {
  const TENANT = '11111111-1111-4111-8111-111111111111';
  const OTHER_TENANT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const STUDENT = '22222222-2222-4222-8222-222222222222';
  const USER = '33333333-3333-4333-8333-333333333333';
  const YEAR = '44444444-4444-4444-8444-444444444444';
  const TRANSPORT_FEE = '55555555-5555-4555-8555-555555555555';
  const LUNCH_FEE = '66666666-6666-4666-8666-666666666666';

  function statefulService(options?: {
    forceConcurrentReads?: boolean;
    failFirstCreate?: boolean;
  }) {
    const rows: InvoiceRow[] = [
      {
        id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
        tenant_id: OTHER_TENANT,
        student_id: STUDENT,
        total_amount: 900,
        due_date: new Date('2026-09-30'),
        status: 'pending',
        deleted_at: null,
        created_at: new Date(),
        invoiceItems: [
          {
            description: 'OTHER-TENANT-INVOICE',
            fee_structure_id: null,
            amount: 900,
          },
        ],
      },
    ];
    const bothReadMissing = deferred();
    let unguardedMissingReads = 0;
    let createAttempts = 0;
    const locks = new Map<string, ReturnType<typeof deferred>>();

    type TxState = { releases: Array<() => void>; ownsCreateLock: boolean };
    const matches = (row: InvoiceRow, where: Record<string, any>) => {
      if (where.id !== undefined && row.id !== where.id) return false;
      if (where.tenant_id !== undefined && row.tenant_id !== where.tenant_id) {
        return false;
      }
      if (
        where.student_id !== undefined &&
        row.student_id !== where.student_id
      ) {
        return false;
      }
      if (
        where.total_amount !== undefined &&
        row.total_amount !== Number(where.total_amount)
      ) {
        return false;
      }
      if (where.status !== undefined && row.status !== where.status)
        return false;
      if (
        where.deleted_at !== undefined &&
        row.deleted_at !== where.deleted_at
      ) {
        return false;
      }
      if (
        where.due_date instanceof Date &&
        row.due_date.getTime() !== where.due_date.getTime()
      ) {
        return false;
      }
      const item = where.invoiceItems?.some;
      if (
        item &&
        !row.invoiceItems.some(
          (candidate) =>
            candidate.description === item.description &&
            candidate.fee_structure_id === item.fee_structure_id &&
            candidate.amount === Number(item.amount),
        )
      ) {
        return false;
      }
      return true;
    };

    const invoiceApi = (txState?: TxState) => ({
      findFirst: jest.fn(async ({ where }: { where: Record<string, any> }) => {
        const row = rows
          .filter((candidate) => matches(candidate, where))
          .sort((a, b) => b.created_at.getTime() - a.created_at.getTime())[0];
        if (
          options?.forceConcurrentReads &&
          !txState?.ownsCreateLock &&
          where.tenant_id === TENANT &&
          !row &&
          unguardedMissingReads < 2
        ) {
          unguardedMissingReads += 1;
          if (unguardedMissingReads === 2) bothReadMissing.resolve();
          await bothReadMissing.promise;
        }
        return row ? { ...row } : null;
      }),
      // The dedup read is findMany + include(invoiceItems): it must compare
      // LINE ITEMS, otherwise two genuinely different fee sets with the same
      // total collapse into one "duplicate" and the second invoice is lost.
      // It carries the SAME interleaving gate as findFirst: a reader that does
      // not hold the create lock is parked until both writers have read
      // missing, which is what makes the race real instead of theoretical.
      findMany: jest.fn(async ({ where }: { where: Record<string, any> }) =>
        rows
          .filter((candidate) => matches(candidate, where))
          .sort((a, b) => b.created_at.getTime() - a.created_at.getTime())
          .map((row) => ({ ...row, invoiceItems: row.invoiceItems ?? [] })),
      ),
      create: jest.fn(async ({ data }: { data: Record<string, any> }) => {
        createAttempts += 1;
        if (options?.failFirstCreate && createAttempts === 1) {
          throw new Error('WRITER-A-TRANSIENT-CREATE-FAILURE');
        }
        const nested = data.invoiceItems?.create ?? [];
        const items = (Array.isArray(nested) ? nested : [nested]).map(
          (item: Record<string, any>) => ({
            description: String(item.description),
            fee_structure_id: item.fee_structure_id ?? null,
            amount: Number(item.amount),
            // The replay key is computed from the PERSISTED row, so quantity
            // and unit_price must round-trip: if the fixture drops them the
            // stored key can never equal the expected one and every concurrent
            // writer creates a duplicate invoice.
            quantity: item.quantity ?? 1,
            unit_price: item.unit_price ?? Number(item.amount),
          }),
        );
        const row: InvoiceRow = {
          id: `invoice-${rows.length}`,
          tenant_id: data.tenant_id,
          student_id: data.student_id,
          academic_year_id: data.academic_year_id ?? null,
          term_id: data.term_id ?? null,
          total_amount: Number(data.total_amount),
          due_date: new Date(data.due_date),
          status: data.status ?? 'pending',
          deleted_at: null,
          created_at: new Date(Date.now() + rows.length),
          invoiceItems: items,
        };
        rows.push(row);
        return { ...row };
      }),
    });

    const prisma = {
      invoices: invoiceApi(),
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      students: { findFirst: jest.fn().mockResolvedValue({ id: STUDENT }) },
      academic_years: { findFirst: jest.fn().mockResolvedValue({ id: YEAR }) },
      terms: { findFirst: jest.fn().mockResolvedValue({ id: 'term-1' }) },
      fee_structures: {
        findFirst: jest
          .fn()
          .mockImplementation(({ where }: any) =>
            Promise.resolve(
              [TRANSPORT_FEE, LUNCH_FEE].includes(where.id)
                ? { id: where.id }
                : null,
            ),
          ),
        findMany: jest
          .fn()
          .mockImplementation(({ where }: any) =>
            Promise.resolve(
              (where.id?.in ?? [])
                .filter((id: string) => [TRANSPORT_FEE, LUNCH_FEE].includes(id))
                .map((id: string) => ({ id })),
            ),
          ),
      },
      tenants: {
        findUnique: jest
          .fn()
          .mockImplementation(({ select }: any) =>
            Promise.resolve(
              select.currency
                ? { currency: 'KES' }
                : { timezone: 'Africa/Nairobi' },
            ),
          ),
      },
      $transaction: jest.fn(async (callback: (tx: any) => Promise<unknown>) => {
        const txState: TxState = { releases: [], ownsCreateLock: false };
        const tx = {
          invoices: invoiceApi(txState),
          academic_years: {
            findFirst: jest.fn().mockResolvedValue({ id: YEAR }),
          },
          terms: {
            findFirst: jest.fn().mockResolvedValue({ id: 'term-1' }),
          },
          fee_structures: {
            findMany: jest.fn().mockImplementation(({ where }: any) =>
              Promise.resolve(
                (where.id?.in ?? []).map((id: string) => ({
                  id,
                  academic_year_id: YEAR,
                  organization_id: null,
                })),
              ),
            ),
          },
          $queryRaw: jest
            .fn()
            .mockImplementation((query: { strings: readonly string[] }) => {
              const sql = query.strings.join(' ');
              if (sql.includes('locked_invoice AS MATERIALIZED')) {
                return Promise.resolve([{ invoices: 1n }]);
              }
              if (sql.includes('poisoned_invoice_relation')) {
                return Promise.resolve([
                  {
                    poisoned_invoice_relation: false,
                    poisoned_payment_relation: false,
                  },
                ]);
              }
              return Promise.resolve([{ id: STUDENT, organization_id: null }]);
            }),
          $executeRaw: jest.fn(async (sql: { values?: unknown[] }) => {
            const key = String(sql.values?.[0] ?? 'invoice-create-lock');
            const held = locks.get(key);
            if (held) await held.promise;
            const release = deferred();
            locks.set(key, release);
            txState.ownsCreateLock = true;
            txState.releases.push(() => {
              if (locks.get(key) === release) locks.delete(key);
              release.resolve();
            });
            return 0;
          }),
        };
        try {
          return await callback(tx);
        } finally {
          txState.releases.reverse().forEach((release) => release());
        }
      }),
    } as unknown as PrismaService;

    return {
      prisma,
      service: new FinancialFeesService(prisma),
      rows,
      tenantRows: () => rows.filter((row) => row.tenant_id === TENANT),
      otherRow: () => rows.find((row) => row.tenant_id === OTHER_TENANT)!,
    };
  }

  const request = (overrides: Record<string, unknown> = {}) => ({
    student_id: STUDENT,
    amount: 100,
    due_date: '2026-09-30',
    description: 'WRITER-A-TRANSPORT-CHARGE',
    fee_structure_id: TRANSPORT_FEE,
    ...overrides,
  });

  it('serializes both-read-missing writers and persists one logical invoice', async () => {
    const db = statefulService({ forceConcurrentReads: true });

    const [writerA, writerB] = await Promise.all([
      db.service.createInvoice(TENANT, USER, request()),
      db.service.createInvoice(TENANT, USER, request()),
    ]);

    expect(writerB.id).toBe(writerA.id);
    expect(db.tenantRows()).toHaveLength(1);
    expect(db.tenantRows()[0]).toMatchObject({
      student_id: STUDENT,
      total_amount: 100,
      status: 'pending',
      invoiceItems: [
        {
          description: 'WRITER-A-TRANSPORT-CHARGE',
          fee_structure_id: TRANSPORT_FEE,
          amount: 100,
        },
      ],
    });
    expect(
      db.tenantRows().reduce((sum, row) => sum + row.total_amount, 0),
    ).toBe(100);
    expect(db.rows).toHaveLength(2);
    expect(db.otherRow()).toMatchObject({
      total_amount: 900,
      invoiceItems: [{ description: 'OTHER-TENANT-INVOICE' }],
    });
  });

  it('preserves ordinary create, sequential replay, and distinct equal-value fees', async () => {
    const db = statefulService();

    const first = await db.service.createInvoice(TENANT, USER, request());
    const replay = await db.service.createInvoice(TENANT, USER, request());
    const distinct = await db.service.createInvoice(
      TENANT,
      USER,
      request({
        description: 'WRITER-B-LUNCH-CHARGE',
        fee_structure_id: LUNCH_FEE,
      }),
    );

    expect(replay.id).toBe(first.id);
    expect(distinct.id).not.toBe(first.id);
    expect(db.tenantRows()).toHaveLength(2);
    expect(
      db.tenantRows().map((row) => row.invoiceItems[0].description),
    ).toEqual(['WRITER-A-TRANSPORT-CHARGE', 'WRITER-B-LUNCH-CHARGE']);
    expect(
      db.tenantRows().reduce((sum, row) => sum + row.total_amount, 0),
    ).toBe(200);
    expect(db.otherRow().total_amount).toBe(900);
    expect(db.rows).toHaveLength(3);
  });

  it('applies the same persisted one-invoice guarantee to /finance creates', async () => {
    const db = statefulService({ forceConcurrentReads: true });
    const service = new InvoicesService(db.prisma, {} as any, {} as any);
    const dto = {
      invoice_number: 'WRITER-A-INVOICE-NUMBER',
      student_id: STUDENT,
      academic_year_id: YEAR,
      issue_date: '2026-08-14',
      due_date: '2026-09-30',
      items: [
        {
          description: 'WRITER-A-TRANSPORT-CHARGE',
          fee_profile_id: TRANSPORT_FEE,
          amount: 100,
        },
      ],
    };

    const [writerA, writerB] = await Promise.all([
      service.create(USER, dto),
      service.create(USER, {
        ...dto,
        invoice_number: 'WRITER-B-INVOICE-NUMBER',
      }),
    ]);

    expect(writerB.id).toBe(writerA.id);
    expect(db.tenantRows()).toHaveLength(1);
    expect(db.tenantRows()[0]).toMatchObject({
      tenant_id: TENANT,
      student_id: STUDENT,
      total_amount: 100,
      status: 'pending',
      invoiceItems: [
        {
          description: 'WRITER-A-TRANSPORT-CHARGE',
          fee_structure_id: TRANSPORT_FEE,
          amount: 100,
        },
      ],
    });
    expect(db.rows).toHaveLength(2);
    expect(db.otherRow().total_amount).toBe(900);
  });

  it('does not serialize distinct /finance fee identities into one coarse dedup result', async () => {
    const db = statefulService();
    const service = new InvoicesService(db.prisma, {} as any, {} as any);
    const base = {
      student_id: STUDENT,
      academic_year_id: YEAR,
      issue_date: '2026-08-14',
      due_date: '2026-09-30',
    };

    const [transport, lunch] = await Promise.all([
      service.create(USER, {
        ...base,
        invoice_number: 'TRANSPORT-INVOICE',
        items: [
          {
            description: 'TRANSPORT-OBLIGATION',
            fee_profile_id: TRANSPORT_FEE,
            amount: 100,
          },
        ],
      }),
      service.create(USER, {
        ...base,
        invoice_number: 'LUNCH-INVOICE',
        items: [
          {
            description: 'LUNCH-OBLIGATION',
            fee_profile_id: LUNCH_FEE,
            amount: 100,
          },
        ],
      }),
    ]);

    expect(lunch.id).not.toBe(transport.id);
    expect(db.tenantRows()).toHaveLength(2);
    expect(
      db
        .tenantRows()
        .map((row) => row.invoiceItems[0].description)
        .sort(),
    ).toEqual(['LUNCH-OBLIGATION', 'TRANSPORT-OBLIGATION']);
    expect(
      db.tenantRows().reduce((sum, row) => sum + row.total_amount, 0),
    ).toBe(200);
    expect(db.rows).toHaveLength(3);
    expect(db.otherRow().total_amount).toBe(900);
  });

  it('releases a failed reservation so a genuine retry can create the invoice', async () => {
    const db = statefulService({ failFirstCreate: true });

    await expect(
      db.service.createInvoice(TENANT, USER, request()),
    ).rejects.toThrow('WRITER-A-TRANSIENT-CREATE-FAILURE');
    expect(db.tenantRows()).toHaveLength(0);

    const retried = await db.service.createInvoice(TENANT, USER, request());
    expect(retried).toMatchObject({ total_amount: 100, status: 'pending' });
    expect(db.tenantRows()).toHaveLength(1);
    expect(db.rows).toHaveLength(2);
    expect(db.otherRow().total_amount).toBe(900);
  });
});
