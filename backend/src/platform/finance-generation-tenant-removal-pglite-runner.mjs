// BP-TENANT-DELETE-001 (feature 36 FR-019), database half. Test support for
// finance-generation-tenant-removal.repo-contract.test.ts: jest cannot load
// PGlite, so the replay runs here in a child process.
//
// Two databases are built from the committed chain: `before` stops ahead of the
// 202612230420 block, `after` replays everything. The same scenarios run in both
// and one JSON report is printed. Every write is made with triggers and foreign
// keys active.
import { randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

const MIGRATIONS = join(
  dirname(fileURLToPath(import.meta.url)),
  '../../../supabase/migrations',
);
// A file name in the block sorts after this bare prefix, so `before` excludes it.
const FIX_BLOCK = '202612230420';
const BUMP = 'public.bump_finance_materialization_generation()';

// The fifteen tables that carry the trigger, parents first.
const TABLES = [
  'organizations',
  'profiles',
  'students',
  'guardians',
  'student_guardians',
  'academic_years',
  'terms',
  'fee_structures',
  'invoices',
  'invoice_items',
  'payments',
  'payment_allocations',
  'refunds',
  'credit_notes',
  'credit_note_applications',
];

/** One statement list per table: each list is one transaction. */
function fixture(tenant) {
  const id = Object.fromEntries(
    [...TABLES, 'school', 'user'].map((name) => [name, randomUUID()]),
  );
  const row = (table, values) => {
    const columns = Object.keys(values);
    return {
      sql: `INSERT INTO public.${table} (${columns.join(', ')}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(', ')})`,
      values: Object.values(values),
    };
  };
  const owned = (table, values) =>
    row(table, { id: id[table], tenant_id: tenant, ...values });
  const inserts = {
    organizations: [
      owned('organizations', { name: 'School', type: 'school' }),
      // ADR-006: a school leaf commits with exactly one school profile.
      row('schools', {
        id: id.school,
        tenant_id: tenant,
        organization_id: id.organizations,
        name: 'School',
      }),
    ],
    profiles: [owned('profiles', { organization_id: id.organizations })],
    students: [
      owned('students', {
        organization_id: id.organizations,
        admission_number: `A-${id.students}`,
        first_name: 'Ada',
        last_name: 'Learner',
      }),
    ],
    guardians: [
      owned('guardians', {
        first_name: 'Grace',
        last_name: 'Guardian',
        phone_primary: '+254700000000',
      }),
    ],
    student_guardians: [
      owned('student_guardians', {
        student_id: id.students,
        guardian_id: id.guardians,
        relationship: 'parent',
      }),
    ],
    academic_years: [
      owned('academic_years', {
        name: '2026',
        start_date: '2026-01-01',
        end_date: '2026-12-31',
        status: 'active',
      }),
    ],
    terms: [
      owned('terms', {
        academic_year_id: id.academic_years,
        name: 'Term 1',
        number: 1,
        start_date: '2026-01-01',
        end_date: '2026-04-30',
      }),
    ],
    fee_structures: [
      owned('fee_structures', {
        organization_id: id.organizations,
        academic_year_id: id.academic_years,
        name: 'Tuition',
        category: 'tuition',
        amount: 1000,
        currency: 'KES',
        billing_frequency: 'term',
      }),
    ],
    invoices: [
      owned('invoices', {
        organization_id: id.organizations,
        invoice_number: `I-${id.invoices}`,
        student_id: id.students,
        academic_year_id: id.academic_years,
        term_id: id.terms,
        issue_date: '2026-01-02',
        due_date: '2026-02-02',
        total_amount: 1000,
        balance: 1000,
        currency: 'KES',
        created_by: id.user,
      }),
    ],
    invoice_items: [
      owned('invoice_items', {
        invoice_id: id.invoices,
        fee_structure_id: id.fee_structures,
        description: 'Tuition',
        unit_price: 1000,
      }),
    ],
    payments: [
      owned('payments', {
        organization_id: id.organizations,
        receipt_number: `R-${id.payments}`,
        student_id: id.students,
        invoice_id: id.invoices,
        guardian_id: id.guardians,
        amount: 100,
        currency: 'KES',
        payment_method: 'cash',
        payment_date: '2026-01-03',
      }),
    ],
    payment_allocations: [
      owned('payment_allocations', {
        payment_id: id.payments,
        invoice_id: id.invoices,
        amount: 100,
      }),
    ],
    refunds: [
      owned('refunds', {
        payment_id: id.payments,
        student_id: id.students,
        amount: 10,
      }),
    ],
    credit_notes: [
      owned('credit_notes', {
        student_id: id.students,
        refund_id: id.refunds,
        amount: 10,
        remaining_balance: 10,
      }),
    ],
    credit_note_applications: [
      owned('credit_note_applications', {
        credit_note_id: id.credit_notes,
        invoice_id: id.invoices,
        amount_applied: 5,
      }),
    ],
  };
  return { id, inserts };
}

async function transaction(db, statements, role) {
  await db.exec('BEGIN');
  try {
    if (role) await db.exec(`SET LOCAL ROLE ${role}`);
    for (const { sql, values } of statements) await db.query(sql, values);
    await db.exec('COMMIT');
    return null;
  } catch (error) {
    await db.exec('ROLLBACK');
    return { code: error.code, message: error.message };
  }
}

async function must(db, statements, role) {
  const error = await transaction(db, statements, role);
  if (error)
    throw new Error(`${error.code} ${error.message} :: ${statements[0].sql}`);
}

/** The tenant and the one row the fifteen need that no trigger table holds. */
async function newTenant(db) {
  const tenant = randomUUID();
  const built = fixture(tenant);
  await must(db, [
    {
      sql: `INSERT INTO public.tenants (id, name, type, slug, country_code) VALUES ($1, 'Tenant', 'school', $2, 'KE')`,
      values: [tenant, `t-${tenant}`],
    },
    {
      sql: `INSERT INTO public.users (id, tenant_id, email, first_name, last_name) VALUES ($1, $2, $3, 'Test', 'User')`,
      values: [built.id.user, tenant, `${built.id.user}@example.test`],
    },
    {
      sql: `INSERT INTO auth.users (id, email) VALUES ($1, $2)`,
      values: [built.id.profiles, `${built.id.profiles}@example.test`],
    },
  ]);
  return { tenant, ...built };
}

// Their tenant_id keys do not cascade, so their rows refuse a tenant removal
// whatever the trigger does.
const TENANT_KEY_BLOCKED = ['payment_allocations', 'credit_note_applications'];

async function seededTenant(db, without = []) {
  const seeded = await newTenant(db);
  for (const table of TABLES.filter((t) => !without.includes(t))) {
    await must(db, seeded.inserts[table]);
  }
  return seeded;
}

/** Every generation row as { tenant_id: "revision @ updated_at" }. */
async function generations(db) {
  const { rows } = await db.query(
    `SELECT tenant_id, revision::text AS revision, updated_at::text AS updated_at
       FROM public.finance_materialization_generations`,
  );
  return Object.fromEntries(
    rows.map((r) => [
      r.tenant_id,
      { revision: Number(r.revision), updated_at: r.updated_at },
    ]),
  );
}

async function tenantRows(db, tenant) {
  const counts = {};
  for (const table of TABLES) {
    const { rows } = await db.query(
      `SELECT count(*)::int AS n FROM public.${table} WHERE tenant_id = $1`,
      [tenant],
    );
    counts[table] = rows[0].n;
  }
  return counts;
}

/**
 * Live-tenant writes, one transaction each, as the backend's role. Each entry
 * records how much the home and the second tenant's revisions rose.
 */
async function liveWrites(db) {
  const home = await newTenant(db);
  const away = await newTenant(db);
  const results = [];
  const step = async (name, statements) => {
    const was = await generations(db);
    const error = await transaction(db, statements, 'service_role');
    const is = await generations(db);
    const rise = (tenant) =>
      (is[tenant]?.revision ?? 0) - (was[tenant]?.revision ?? 0);
    results.push({
      name,
      home: rise(home.tenant),
      away: rise(away.tenant),
      error: error?.code ?? null,
    });
  };
  const one = (sql, ...values) => [{ sql, values }];
  const touch = (table) =>
    one(
      `UPDATE public.${table} SET updated_at = now() WHERE id = $1`,
      home.id[table],
    );
  const remove = (table) =>
    one(`DELETE FROM public.${table} WHERE id = $1`, home.id[table]);
  const move = (table, id, tenant) =>
    one(`UPDATE public.${table} SET tenant_id = $1 WHERE id = $2`, tenant, id);

  for (const table of TABLES)
    await step(`insert ${table}`, home.inserts[table]);
  for (const table of TABLES) await step(`update ${table}`, touch(table));

  const loose = {
    guardians: randomUUID(),
    academic_years: randomUUID(),
    payments: randomUUID(),
  };
  await step(
    'insert loose guardians',
    one(
      `INSERT INTO public.guardians (id, tenant_id, first_name, last_name, phone_primary) VALUES ($1, $2, 'Lee', 'Loose', '+254700000001')`,
      loose.guardians,
      home.tenant,
    ),
  );
  await step(
    'insert loose academic_years',
    one(
      `INSERT INTO public.academic_years (id, tenant_id, name, start_date, end_date, status) VALUES ($1, $2, '2027', '2027-01-01', '2027-12-31', 'planned')`,
      loose.academic_years,
      home.tenant,
    ),
  );
  await step(
    'insert loose payments',
    one(
      `INSERT INTO public.payments (id, tenant_id, receipt_number, student_id, amount, payment_method, payment_date) VALUES ($1, $2, $3, $4, 50, 'cash', '2026-01-04')`,
      loose.payments,
      home.tenant,
      `R-${loose.payments}`,
      home.id.students,
    ),
  );
  for (const [table, id] of Object.entries(loose)) {
    await step(`move ${table}`, move(table, id, away.tenant));
    await step(`move back ${table}`, move(table, id, home.tenant));
  }
  await step(
    'refused insert for an unknown tenant',
    one(
      `INSERT INTO public.guardians (tenant_id, first_name, last_name, phone_primary) VALUES ($1, 'No', 'Tenant', '+254700000002')`,
      randomUUID(),
    ),
  );
  await step(
    'refused move to an unknown tenant',
    move('guardians', loose.guardians, randomUUID()),
  );

  // Deletes, including the cascades and SET NULL updates a live tenant sees.
  await step(
    'delete guardians (cascades its link, clears payments.guardian_id)',
    remove('guardians'),
  );
  await step(
    'delete fee_structures (clears invoice_items.fee_structure_id)',
    remove('fee_structures'),
  );
  await step(
    'delete refunds (clears credit_notes.refund_id)',
    remove('refunds'),
  );
  for (const table of [
    'credit_note_applications',
    'credit_notes',
    'payment_allocations',
    'invoice_items',
    'payments',
    'invoices',
    'terms',
  ]) {
    await step(`delete ${table}`, remove(table));
  }
  await step(
    'delete students (cascades the loose payment)',
    remove('students'),
  );
  await step('delete academic_years', remove('academic_years'));
  await step('delete profiles', remove('profiles'));
  await step('delete organizations', remove('organizations'));
  return results;
}

/**
 * Remove one tenant's rows and record what the generation table saw. `first`
 * runs in the same transaction, ahead of the tenant.
 */
async function removal(db, doomed, first = []) {
  await db.exec('DELETE FROM pg_temp.removal_probe');
  const was = await generations(db);
  const held = await tenantRows(db, doomed.tenant);
  const error = await transaction(db, [
    ...first.map((table) => ({
      sql: `DELETE FROM public.${table} WHERE tenant_id = $1`,
      values: [doomed.tenant],
    })),
    {
      sql: 'DELETE FROM public.tenants WHERE id = $1',
      values: [doomed.tenant],
    },
  ]);
  const is = await generations(db);
  const { rows } = await db.query(
    'SELECT tenant_id, op FROM pg_temp.removal_probe',
  );
  const others = (all) =>
    Object.fromEntries(
      Object.entries(all).filter(([tenant]) => tenant !== doomed.tenant),
    );
  const { rows: left } = await db.query(
    'SELECT count(*)::int AS n FROM public.tenants WHERE id = $1',
    [doomed.tenant],
  );
  return {
    error,
    held,
    left: await tenantRows(db, doomed.tenant),
    tenantLeft: left[0].n,
    hadGeneration: doomed.tenant in was,
    keptGeneration: doomed.tenant in is,
    ownWrites: rows.filter((r) => r.tenant_id === doomed.tenant).length,
    otherWrites: rows.filter((r) => r.tenant_id !== doomed.tenant).length,
    othersBefore: others(was),
    othersAfter: others(is),
  };
}

async function removals(db) {
  // Watches every write to the generation table; a rolled-back one leaves no line.
  // The log is this session's own scratch table, never part of the schema.
  await db.exec(`
    CREATE TEMP TABLE removal_probe (tenant_id uuid NOT NULL, op text NOT NULL);
    CREATE FUNCTION removal_probe_log() RETURNS trigger LANGUAGE plpgsql AS
      $$ BEGIN INSERT INTO pg_temp.removal_probe VALUES (NEW.tenant_id, TG_OP); RETURN NULL; END $$;
    CREATE TRIGGER removal_probe AFTER INSERT OR UPDATE ON public.finance_materialization_generations
      FOR EACH ROW EXECUTE FUNCTION removal_probe_log();
  `);
  await seededTenant(db); // a bystander with its own generation row
  const full = await removal(db, await seededTenant(db, TENANT_KEY_BLOCKED));
  const cleared = await removal(db, await seededTenant(db), TENANT_KEY_BLOCKED);
  const unmarked = await seededTenant(db, TENANT_KEY_BLOCKED);
  await db.query(
    'DELETE FROM public.finance_materialization_generations WHERE tenant_id = $1',
    [unmarked.tenant],
  );
  const withoutGeneration = await removal(db, unmarked);
  const blocked = {};
  for (const table of TENANT_KEY_BLOCKED) {
    const others = TENANT_KEY_BLOCKED.filter((t) => t !== table);
    blocked[table] = (await removal(db, await seededTenant(db, others))).error;
  }
  return { full, cleared, withoutGeneration, blocked };
}

async function catalog(db) {
  const one = async (sql, values) => (await db.query(sql, values)).rows;
  const [fn] = await one(
    `SELECT p.prosecdef AS definer, p.proconfig AS config, p.proacl::text AS acl,
            pg_get_userbyid(p.proowner) AS owner,
            pg_get_userbyid(t.relowner) AS tenants_owner,
            t.relforcerowsecurity AS tenants_forced_rls,
            EXISTS (SELECT 1 FROM aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                     WHERE a.grantee = 0 AND a.privilege_type = 'EXECUTE') AS public_execute
       FROM pg_proc p, pg_class t
      WHERE p.oid = $1::regprocedure AND t.oid = 'public.tenants'::regclass`,
    [BUMP],
  );
  const executors = await one(
    `SELECT rolname FROM pg_roles WHERE has_function_privilege(oid, $1::regprocedure, 'EXECUTE') ORDER BY rolname`,
    [BUMP],
  );
  const triggers = await one(
    `SELECT pg_get_triggerdef(oid) AS def FROM pg_trigger WHERE tgfoid = $1::regprocedure ORDER BY 1`,
    [BUMP],
  );
  const [lock] = await one(
    `SELECT pg_get_functiondef('public.lock_finance_tenant_writer(uuid)'::regprocedure) AS def`,
  );
  return {
    ...fn,
    executors: executors.map((r) => r.rolname),
    triggers: triggers.map((r) => r.def),
    lockFunction: lock.def,
  };
}

async function chain(upTo) {
  const { db, files, failures } = await replayChain(MIGRATIONS, { upTo });
  try {
    return {
      files: files.length,
      failures,
      catalog: await catalog(db),
      writes: await liveWrites(db),
      removals: await removals(db),
    };
  } finally {
    await db.close();
  }
}

const before = await chain(FIX_BLOCK);
const after = await chain(undefined);
process.stdout.write(JSON.stringify({ before, after }));
