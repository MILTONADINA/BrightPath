// Host-only PostgreSQL-engine proof on the whole committed migration chain; no
// network, provider or shared stack. Prints one JSON report of what each client
// role could read and write, for platform-payment-rls.repo-contract.test.ts.
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

const TABLES = [
  'platform_payment_callback_receipts',
  'platform_payment_callback_unmatched',
  'platform_payment_journal',
  'platform_payment_quotes',
];
const ROLES = ['anon', 'authenticated'];
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const [tenant, school, invoice, payment] = [1, 2, 3, 4].map(id);

const { db, files, failures } = await replayChain(
  fileURLToPath(new URL('../../../supabase/migrations', import.meta.url)),
);

/** One row in each table, so "reads nothing" is never true of an empty table. */
async function seed() {
  await db.query(
    `INSERT INTO public.tenants (id,name,type,slug,country_code) VALUES ($1,'Proof','school','proof','GH')`,
    [tenant],
  );
  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO public.organizations (id,tenant_id,name,type,is_active) VALUES ($1,$2,'Proof','school',true)`,
      [school, tenant],
    );
    await tx.query(
      `INSERT INTO public.schools (id,tenant_id,organization_id,name,country) VALUES ($1,$2,$1,'Proof','GH')`,
      [school, tenant],
    );
  });
  await db.query(
    `INSERT INTO public.subscription_invoices
     (id,tenant_id,invoice_number,amount,total_amount,currency,billing_period_start,billing_period_end,due_date,status)
     VALUES ($1,$2,'PROOF-1',100,100,'USD','2027-01-01','2027-02-01','2027-01-01','pending')`,
    [invoice, tenant],
  );
  await db.query(
    `INSERT INTO public.subscription_payments
     (id,tenant_id,invoice_id,amount,currency,payment_method,payment_reference,status)
     VALUES ($1,$2,$3,100,'USD','card','reservation:proof','pending')`,
    [payment, tenant, invoice],
  );
  await db.query(
    `INSERT INTO public.platform_payment_quotes
     (payment_id,tenant_id,school_id,invoice_id,quote_id,country,currency,amount_minor)
     VALUES ($1,$2,$3,$4,'quote-proof','GH','USD',10000)`,
    [payment, tenant, school, invoice],
  );
  // The journal's write guard is proven elsewhere; only visibility matters here.
  await db.exec(
    'ALTER TABLE public.platform_payment_journal DISABLE TRIGGER USER',
  );
  await db.query(
    `INSERT INTO public.platform_payment_journal
     (payment_id,tenant_id,school_id,sequence,provider,merchant,kind,actor,occurred_at)
     VALUES ($1,$2,$3,1,'stripe','acct_proof','reserved','server','2026-12-22T12:00:00Z')`,
    [payment, tenant, school],
  );
  await db.exec(
    'ALTER TABLE public.platform_payment_journal ENABLE TRIGGER USER',
  );
  // Its dispatch correlation is proven elsewhere too.
  await db.exec(
    'ALTER TABLE public.platform_payment_callback_receipts DISABLE TRIGGER USER',
  );
  await db.query(
    `INSERT INTO public.platform_payment_callback_receipts
     (payment_id,tenant_id,school_id,merchant,correlation_digest,body_digest,disposition,observed_at)
     VALUES ($1,$2,$3,'174379',repeat('a',64),repeat('b',64),'received',now())`,
    [payment, tenant, school],
  );
  await db.exec(
    'ALTER TABLE public.platform_payment_callback_receipts ENABLE TRIGGER USER',
  );
  await db.query(
    `INSERT INTO public.platform_payment_callback_unmatched
     (merchant,correlation_digest,body_digest,disposition,observed_at)
     VALUES ('174379',repeat('a',64),repeat('b',64),'uncorrelated',now())`,
  );
}

/** Runs one statement as the role, inside a transaction that is rolled back. */
async function attempt(role, setup, statement) {
  await db.exec('BEGIN');
  try {
    if (setup) await db.exec(setup);
    await db.exec(`SET LOCAL ROLE ${role}`);
    const result = await db.query(statement);
    return statement.startsWith('SELECT')
      ? `rows:${result.rows[0].n}`
      : `affected:${result.affectedRows}`;
  } catch (error) {
    if (/permission denied/.test(error.message)) return 'permission denied';
    if (/row-level security/.test(error.message)) return 'row-level security';
    return `error: ${error.message}`;
  } finally {
    await db.exec('ROLLBACK');
  }
}

const statements = (table) => ({
  read: `SELECT count(*)::int AS n FROM public.${table}`,
  insert: `INSERT INTO public.${table} DEFAULT VALUES`,
  update: `UPDATE public.${table} SET merchant = merchant`,
  delete: `DELETE FROM public.${table}`,
});

/** A later mistake: every privilege, a permissive policy and no write guard. */
const mistake = (table, role) => `
  GRANT USAGE ON SCHEMA public TO ${role};
  GRANT SELECT, INSERT, UPDATE, DELETE ON public.${table} TO ${role};
  CREATE POLICY planted ON public.${table} FOR ALL TO ${role} USING (true) WITH CHECK (true);
  ALTER TABLE public.${table} DISABLE TRIGGER USER;`;

try {
  const report = { migrations: files.length, failures, tables: {} };
  await seed();
  for (const table of TABLES) {
    const run = statements(table);
    // The quote table has no merchant column.
    if (table === 'platform_payment_quotes')
      run.update = `UPDATE public.${table} SET quote_id = quote_id`;
    const indexes = await db.query(
      `SELECT a.attname AS column FROM pg_index i
       JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = i.indkey[0]
       WHERE i.indrelid = $1::regclass AND i.indpred IS NULL`,
      [`public.${table}`],
    );
    const entry = {
      leadingColumns: indexes.rows.map((row) => row.column),
      serviceReads: await attempt(
        'service_role',
        'GRANT USAGE ON SCHEMA public TO service_role',
        run.read,
      ),
    };
    for (const role of ROLES) {
      entry[role] = { shipped: {}, mistaken: {} };
      for (const [name, statement] of Object.entries(run)) {
        entry[role].shipped[name] = await attempt(role, '', statement);
        entry[role].mistaken[name] = await attempt(
          role,
          mistake(table, role),
          statement,
        );
      }
    }
    report.tables[table] = entry;
  }
  process.stdout.write(JSON.stringify(report));
} finally {
  await db.close();
}
