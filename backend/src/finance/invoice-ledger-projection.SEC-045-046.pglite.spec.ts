import { execFileSync } from 'node:child_process';
import { Prisma } from '@prisma/client';
import { readInvoiceNetAllocations } from './invoice-ledger-projection.helper';
import { adjustInvoiceLedgerGroups } from './invoice-ledger-aggregate.helper';
import { invoiceLedgerPaidDelta } from './invoice-ledger-aggregate.helper';
import { readLedgerInvoiceListPage } from './invoice-ledger-list-page.helper';
import {
  TENANT,
  SCHOOL,
  INVOICE,
  STUDENT,
} from './ledger-settled-invoice.SEC-045-046.spec-helper';

// Execute the shipped parameterized SQL, not a JavaScript reimplementation.
// Minimal isolated tables exercise scope and netting; this is not a migration
// or multi-connection concurrency proof.
it('SEC-045/046 SQL nets only the exact tenant/school/student/currency obligation', async () => {
  let statement: Prisma.Sql = Prisma.empty;
  const client = Object.assign(Object.create(null), {
    $queryRaw: (query: Prisma.Sql) => {
      statement = query;
      return Promise.resolve([]);
    },
  });
  await readInvoiceNetAllocations(client, TENANT, [INVOICE], {
    tenantWide: false,
    organizationIds: [SCHOOL],
  });
  const netStatement = statement;
  await adjustInvoiceLedgerGroups(client, TENANT, [], Prisma.empty, {
    tenantWide: false,
    organizationIds: [SCHOOL],
  });
  const script = `
    import { PGlite } from '@electric-sql/pglite';
    let input = ''; for await (const chunk of process.stdin) input += chunk;
    const { text, values, aggregate, tenant, school, invoice, student } = JSON.parse(input);
    const db = new PGlite();
    try {
      await db.exec('CREATE TABLE students(id uuid, tenant_id uuid, organization_id uuid); CREATE TABLE invoices(id uuid, tenant_id uuid, student_id uuid, deleted_at timestamptz, currency text, amount_paid numeric(15,2), total_amount numeric(15,2), status text); CREATE TABLE ledger_allocations(tenant_id uuid, organization_id uuid, obligation_id uuid, student_id uuid, currency text, kind text, amount numeric(15,2));');
      await db.query('INSERT INTO students VALUES ($1,$2,$3)', [student,tenant,school]);
      await db.query('INSERT INTO invoices VALUES ($1,$2,$3,NULL,$4,10,100,$5)', [invoice,tenant,student,'KES','pending']);
      const insert = 'INSERT INTO ledger_allocations VALUES ($1,$2,$3,$4,$5,$6,$7)';
      const foreign = '66666666-6666-4666-8666-666666666666';
      for (const fact of [
        [tenant,school,invoice,student,'KES','allocate','100.00'],
        [tenant,school,invoice,student,'KES','unwind','25.00'],
        [foreign,school,invoice,student,'KES','allocate','900.00'],
        [tenant,foreign,invoice,student,'KES','allocate','900.00'],
        [tenant,school,foreign,student,'KES','allocate','900.00'],
        [tenant,school,invoice,foreign,'KES','allocate','900.00'],
        [tenant,school,invoice,student,'USD','allocate','900.00'],
      ]) await db.query(insert, fact);
      const own = (await db.query(text,values)).rows;
      const wrongSchool = (await db.query(text, values.map(v => v === school ? foreign : v))).rows;
      const wrongTenant = (await db.query(text, values.map(v => v === tenant ? foreign : v))).rows;
      const partial = (await db.query(aggregate.text, aggregate.values)).rows;
      await db.query(insert, [tenant,school,invoice,student,'KES','allocate','15.00']);
      const settled = (await db.query(aggregate.text, aggregate.values)).rows;
      process.stdout.write(JSON.stringify({own, wrongSchool, wrongTenant, partial, settled}));
    } finally { await db.close(); }
  `;
  const observed: {
    own: { obligation_id: string; net_allocated: string }[];
    wrongSchool: unknown[];
    wrongTenant: unknown[];
    partial: {
      legacy_status: string;
      status: string;
      paid: string;
      legacy_paid: string;
      count: number;
    }[];
    settled: { status: string; paid: string; count: number }[];
  } = JSON.parse(
    execFileSync(process.execPath, ['--input-type=module', '-e', script], {
      input: JSON.stringify({
        text: netStatement.text,
        values: netStatement.values,
        aggregate: { text: statement.text, values: statement.values },
        tenant: TENANT,
        school: SCHOOL,
        invoice: INVOICE,
        student: STUDENT,
      }),
      timeout: 240_000,
      maxBuffer: 1024 * 1024,
    }).toString(),
  );
  expect(observed.own).toHaveLength(1);
  expect(observed.own[0].obligation_id).toBe(INVOICE);
  expect(new Prisma.Decimal(observed.own[0].net_allocated).toFixed(2)).toBe(
    '75.00',
  );
  expect(observed.wrongSchool).toEqual([]);
  expect(observed.wrongTenant).toEqual([]);
  expect(observed.partial).toHaveLength(1);
  expect(observed.partial[0]).toMatchObject({
    legacy_status: 'pending',
    status: 'partial',
    count: 1,
  });
  expect(new Prisma.Decimal(observed.partial[0].legacy_paid).toFixed(2)).toBe(
    '10.00',
  );
  expect(new Prisma.Decimal(observed.partial[0].paid).toFixed(2)).toBe('85.00');
  expect(observed.settled).toHaveLength(1);
  expect(observed.settled[0]).toMatchObject({ status: 'paid', count: 1 });
  expect(new Prisma.Decimal(observed.settled[0].paid).toFixed(2)).toBe(
    '100.00',
  );
}, 260_000);

it.each(['pending', 'paid'])(
  'filters %s, counts and pages effective ledger status in PostgreSQL before limiting',
  async (primary) => {
    const queries: Array<{ name: string; text: string; values: unknown[] }> =
      [];
    let name = '';
    const client = Object.assign(Object.create(null), {
      $queryRaw: (query: Prisma.Sql) => {
        queries.push({ name, text: query.text, values: query.values });
        return Promise.resolve([]);
      },
    });
    const scope = { tenantWide: false, organizationIds: [SCHOOL] };
    const older = '77777777-7777-4777-8777-777777777777';
    for (const status of ['pending', 'paid', 'partial', 'pending,paid']) {
      name = status;
      await readLedgerInvoiceListPage(
        client,
        TENANT,
        { status },
        1,
        undefined,
        scope,
      );
    }
    name = 'cursor';
    await readLedgerInvoiceListPage(
      client,
      TENANT,
      { status: 'paid' },
      1,
      older,
      scope,
    );
    name = 'badCursor';
    await readLedgerInvoiceListPage(
      client,
      TENANT,
      { status: 'paid' },
      1,
      STUDENT,
      scope,
    );
    name = 'outsideSchool';
    await readLedgerInvoiceListPage(
      client,
      TENANT,
      { status: 'paid' },
      1,
      undefined,
      { tenantWide: false, organizationIds: [STUDENT] },
    );
    name = 'outsideTenant';
    await readLedgerInvoiceListPage(
      client,
      STUDENT,
      { status: 'paid' },
      1,
      undefined,
      scope,
    );
    name = 'outsideDates';
    await readLedgerInvoiceListPage(
      client,
      TENANT,
      { status: 'paid', startDate: '2027-01-01' },
      1,
      undefined,
      scope,
    );
    name = 'delta';
    await invoiceLedgerPaidDelta(
      client,
      TENANT,
      Prisma.sql`AND i.status = 'pending'`,
      scope,
    );
    const script = `
    import { PGlite } from '@electric-sql/pglite';
    let input = ''; for await (const chunk of process.stdin) input += chunk;
    const { queries, tenant, school, student, invoice, older } = JSON.parse(input);
    const db = new PGlite();
    try {
      await db.exec('CREATE TABLE students(id uuid, tenant_id uuid, organization_id uuid); CREATE TABLE invoices(id uuid, tenant_id uuid, student_id uuid, deleted_at timestamptz, currency text, amount_paid numeric(15,2), total_amount numeric(15,2), status text, created_at timestamptz, issue_date date, term_id uuid); CREATE TABLE ledger_allocations(tenant_id uuid, organization_id uuid, obligation_id uuid, student_id uuid, currency text, kind text, amount numeric(15,2));');
      await db.query('INSERT INTO students VALUES ($1,$2,$3)', [student,tenant,school]);
      const insert = 'INSERT INTO invoices VALUES ($1,$2,$3,NULL,$4,$5,100,$6,$7,$8,NULL)';
      await db.query(insert, [invoice,tenant,student,'KES',0,'pending','2026-12-03','2026-12-01']);
      await db.query(insert, [older,tenant,student,'KES',100,'paid','2026-12-02','2026-12-01']);
      await db.query(insert, [student,tenant,student,'KES',0,'pending','2026-12-01','2026-12-01']);
      await db.query('INSERT INTO ledger_allocations VALUES ($1,$2,$3,$4,$5,$6,100)', [tenant,school,invoice,student,'KES','allocate']);
      const observed = {};
      for (const q of queries) observed[q.name] = (await db.query(q.text,q.values)).rows;
      await db.query('INSERT INTO ledger_allocations VALUES ($1,$2,$3,$4,$5,$6,60)', [tenant,school,invoice,student,'KES','unwind']);
      const partial = queries.find(q => q.name === 'partial');
      observed.unwound = (await db.query(partial.text,partial.values)).rows;
      process.stdout.write(JSON.stringify(observed));
    } finally { await db.close(); }
  `;
    const observed: Record<
      string,
      Array<{
        id: string | null;
        total: number;
        valid_anchor: boolean;
        paid_delta?: string;
      }>
    > = JSON.parse(
      execFileSync(process.execPath, ['--input-type=module', '-e', script], {
        input: JSON.stringify({
          queries,
          tenant: TENANT,
          school: SCHOOL,
          student: STUDENT,
          invoice: INVOICE,
          older,
        }),
        timeout: 240_000,
      }).toString(),
    );
    if (primary === 'paid') {
      expect(observed.paid).toMatchObject([
        { id: INVOICE, total: 2 },
        { id: older, total: 2 },
      ]);
    }
    expect(observed.pending).toMatchObject([{ id: STUDENT, total: 1 }]);
    expect(observed.paid).toMatchObject([
      { id: INVOICE, total: 2 },
      { id: older, total: 2 },
    ]);
    expect(observed.partial).toMatchObject([{ id: null, total: 0 }]);
    expect(observed['pending,paid']).toHaveLength(2);
    expect(observed['pending,paid'][0].total).toBe(3);
    expect(observed.cursor).toMatchObject([
      { id: older, total: 2, valid_anchor: true },
    ]);
    expect(observed.badCursor).toMatchObject([
      { id: null, total: 2, valid_anchor: false },
    ]);
    for (const key of ['outsideSchool', 'outsideTenant', 'outsideDates']) {
      expect(observed[key]).toMatchObject([{ id: null, total: 0 }]);
    }
    expect(
      new Prisma.Decimal(observed.delta[0].paid_delta ?? '0').toFixed(2),
    ).toBe('100.00');
    expect(observed.unwound).toMatchObject([{ id: INVOICE, total: 1 }]);
  },
  260_000,
);
