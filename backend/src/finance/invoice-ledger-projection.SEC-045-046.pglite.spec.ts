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

it('legacy two-page continuation never accepts a changed unseen ledger-settled invoice under the same generation', () => {
  const script = `
    const { PGlite } = require('@electric-sql/pglite');
    const { Prisma } = require('@prisma/client');
    const { readLegacyInvoicePage, readLegacyInvoiceById } = require(process.argv[1]);
    const [tenant, school, student, invoice] = JSON.parse(process.argv[2]);
    const older = '77777777-7777-4777-8777-777777777777';
    const oldest = '88888888-8888-4888-8888-888888888888';
    const otherChild = '99999999-9999-4999-8999-999999999999';
    const otherSchool = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const otherTenant = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    const db = new PGlite();
    const matches = (row, where = {}) => Object.entries(where).every(([key, value]) => {
      if (value === undefined) return true;
      if (key === 'AND') return [value].flat().every(w => matches(row, w));
      if (key === 'OR') return value.some(w => matches(row, w));
      if (key === 'NOT') return ![value].flat().some(w => matches(row, w));
      const actual = row[key];
      if (value === null) return actual == null;
      if (typeof value !== 'object') return actual === value;
      if ('in' in value) return value.in.includes(actual);
      if ('not' in value) return actual !== value.not;
      if ('is' in value) return actual != null && matches(actual, value.is);
      if ('none' in value) return !(actual || []).some(r => matches(r, value.none));
      return matches(actual || {}, value);
    });
    const rows = async where => {
      const students = (await db.query('SELECT * FROM students')).rows;
      const invoices = (await db.query('SELECT * FROM invoices ORDER BY created_at DESC, id DESC')).rows;
      return invoices.map(row => ({ ...row,
        students: { ...students.find(s => s.id === row.student_id), organizations: { tenant_id: row.tenant_id } },
        academic_years: { tenant_id: row.tenant_id }, invoiceItems: [], payments: []
      })).filter(row => matches(row, where));
    };
    const tx = {
      $queryRaw: async sql => (await db.query(sql.text, sql.values)).rows,
      students: { findMany: async () => [{ id: student }] },
      student_guardians: { findMany: async () => [] },
      invoices: {
        findFirst: async ({ where }) => (await rows(where))[0] || null,
        findMany: async ({ where, cursor, take }) => {
          const found = await rows(where);
          return found.slice(cursor ? found.findIndex(r => r.id === cursor.id) : 0).slice(0, take);
        },
        count: async ({ where }) => (await rows(where)).length
      }
    };
    const prisma = { $transaction: async work => work(tx) };
    const scope = { tenantWide: false, organizationIds: [school] };
    const read = (status, after, family) => readLegacyInvoicePage(prisma, tenant,
      { status, limit: 1, after }, family ? student : undefined, scope);
    (async () => {
      try {
        // Isolated scalar schema from the installed Prisma model; no migrations,
        // constraints or production connections are used by this read-only probe.
        for (const model of Prisma.dmmf.datamodel.models) {
          if (!['invoices','students','organizations','profiles','academic_years','terms',
            'invoice_items','fee_structures','payments','payment_allocations','credit_notes',
            'credit_note_applications','refunds','guardians','student_guardians','ledger_allocations'].includes(model.name)) continue;
          const fields = model.fields.filter(f => f.kind !== 'object').map(f => {
            const type = f.type === 'Decimal' ? 'numeric(15,2)' : f.type === 'DateTime' ? 'timestamptz'
              : f.type === 'Boolean' ? 'boolean' : f.type === 'Int' ? 'integer'
              : f.type === 'BigInt' ? 'bigint' : f.type === 'Float' ? 'double precision'
              : f.type === 'Json' ? 'jsonb' : f.name === 'id' || f.name.endsWith('_id') ? 'uuid' : 'text';
            return '"' + (f.dbName || f.name) + '" ' + type + (f.isList ? '[]' : '');
          });
          await db.exec('CREATE TABLE "' + (model.dbName || model.name) + '" (' + fields.join(',') + ')');
        }
        // Detail's independent constituent guard is outside this pagination probe.
        await db.exec('CREATE TABLE payment_allocations(id uuid, payment_id uuid, invoice_id uuid, tenant_id uuid, amount numeric(15,2), created_at timestamptz)');
        await db.exec('CREATE FUNCTION finance_invoice_constituents_match(uuid,uuid) RETURNS boolean LANGUAGE sql AS $$ SELECT true $$');
        await db.query('INSERT INTO organizations(id,tenant_id) VALUES ($1,$2),($3,$2)', [school,tenant,otherSchool]);
        await db.query('INSERT INTO academic_years(id,tenant_id,name) VALUES ($1,$2,$3)', [school,tenant,'Year']);
        await db.query('INSERT INTO students(id,tenant_id,organization_id) VALUES ($1,$2,$3),($4,$2,$3),($5,$2,$5),($6,$6,$3)', [student,tenant,school,otherChild,otherSchool,otherTenant]);
        const insert = 'INSERT INTO invoices(id,tenant_id,student_id,academic_year_id,invoice_number,created_at,total_amount,subtotal,amount_paid,balance,status,currency) VALUES ($1::uuid,$2,$3,$4,$1::uuid::text,$5,100,100,0,100,$6,$7)';
        for (const [id, learner, date, owner] of [
          [invoice,student,'2026-12-03',tenant], [older,student,'2026-12-02',tenant],
          [oldest,student,'2026-12-01',tenant], [otherChild,otherChild,'2026-12-04',tenant],
          [otherSchool,otherSchool,'2026-12-05',tenant], [otherTenant,otherTenant,'2026-12-06',otherTenant]
        ]) await db.query(insert,[id,owner,learner,school,date,'pending','KES']);
        await db.query('INSERT INTO ledger_allocations(tenant_id,organization_id,obligation_id,student_id,currency,kind,amount) VALUES ($1,$2,$3,$4,$5,$6,100)', [tenant,school,older,student,'KES','allocate']);
        const first = await read('pending', undefined, true);
        await db.query('UPDATE invoices SET notes=$1 WHERE id=$2', ['changed unseen settlement',older]);
        const continuation = await read('pending', first.meta.nextCursor, true);
        const acceptedChangedUnseen = continuation.data.some(row => row.id === older && row.notes === 'changed unseen settlement');
        const pending = await read('pending', undefined, true);
        await db.query('UPDATE invoices SET notes=$1 WHERE id=$2', ['changed unseen pending',oldest]);
        let changedStatus = 200;
        try { await read('pending', pending.meta.nextCursor, true); }
        catch (error) { changedStatus = error.getStatus(); }
        const paid = await read('paid', undefined, true);
        const detail = await readLegacyInvoiceById(prisma,tenant,older,undefined,scope);
        const staff = await read('pending');
        const family = await read('pending', undefined, true);
        const badAnchor = Buffer.from(JSON.stringify({version:1,kind:'report-generation',position:'at',id:older,generation:family.meta.generation})).toString('base64url');
        let anchorStatus = 200;
        try { await read('pending', badAnchor, true); }
        catch (error) { anchorStatus = error.getStatus(); }
        const legacy = (await db.query('SELECT amount_paid,status FROM invoices WHERE id=$1', [older])).rows[0];
        process.stdout.write(JSON.stringify({first,continuation,acceptedChangedUnseen,changedStatus,paid,detail,staff,family,anchorStatus,legacy}));
      } finally { await db.close(); }
    })().catch(error => { console.error(error.message); process.exitCode = 1; });
  `;
  const observed = JSON.parse(
    execFileSync(
      process.execPath,
      [
        '-r',
        require.resolve('ts-node/register/transpile-only'),
        '-e',
        script,
        require.resolve('../financial/financial-ledger-read.helper'),
        JSON.stringify([TENANT, SCHOOL, STUDENT, INVOICE]),
      ],
      { timeout: 240_000, maxBuffer: 1024 * 1024 },
    ).toString(),
  );
  expect(observed.acceptedChangedUnseen).toBe(false);
  expect(observed.first.data).toMatchObject([
    { id: INVOICE, status: 'pending' },
  ]);
  expect(observed.first.meta.total).toBe(2);
  expect(observed.first.meta.hasMore).toBe(true);
  expect(observed.continuation.data).toMatchObject([
    { id: '88888888-8888-4888-8888-888888888888', status: 'pending' },
  ]);
  expect(observed.continuation.meta.generation).toBe(
    observed.first.meta.generation,
  );
  expect(observed.continuation.meta.total).toBe(2);
  expect(observed.continuation.meta.hasMore).toBe(false);
  expect(observed.continuation.meta.nextCursor).toBeNull();
  expect(observed.changedStatus).toBe(409);
  expect(observed.paid.meta.total).toBe(1);
  expect(observed.paid.data).toMatchObject([
    {
      id: '77777777-7777-4777-8777-777777777777',
      status: 'paid',
      amount_paid: '100.00',
      balance: '0.00',
    },
  ]);
  expect(observed.detail).toMatchObject({
    status: 'paid',
    amount_paid: '100.00',
    balance: '0.00',
  });
  expect(observed.staff.meta.total).toBe(3);
  expect(observed.family.meta.total).toBe(2);
  expect(observed.anchorStatus).toBe(400);
  expect(observed.legacy).toEqual({ amount_paid: '0.00', status: 'pending' });
  process.stdout.write(
    `LEGACY_CONTINUATION accepted_changed_unseen_invoice=${observed.acceptedChangedUnseen} same_generation=${observed.continuation.meta.generation === observed.first.meta.generation} in_cohort_change_status=${observed.changedStatus} family_total=${observed.family.meta.total} staff_total=${observed.staff.meta.total} invalid_anchor_status=${observed.anchorStatus}\n`,
  );
}, 260_000);
