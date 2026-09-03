import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = join(
  here,
  '..',
  '20260902090000_boarding_organization_ownership.sql',
);

const ids = {
  tenant: '10000000-0000-4000-8000-000000000001',
  singleTenant: '10000000-0000-4000-8000-000000000002',
  schoolA: '20000000-0000-4000-8000-000000000001',
  schoolB: '20000000-0000-4000-8000-000000000002',
  singleSchool: '20000000-0000-4000-8000-000000000003',
  studentA: '30000000-0000-4000-8000-000000000001',
  studentB: '30000000-0000-4000-8000-000000000002',
  staffA: '40000000-0000-4000-8000-000000000001',
  houseA: '50000000-0000-4000-8000-000000000001',
  houseB: '50000000-0000-4000-8000-000000000002',
  singleHouse: '50000000-0000-4000-8000-000000000003',
  legacyHouse: '50000000-0000-4000-8000-000000000004',
  year: '60000000-0000-4000-8000-000000000001',
};

async function schema(db) {
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    CREATE FUNCTION public.get_user_tenant_id() RETURNS uuid
      LANGUAGE sql STABLE AS 'SELECT NULL::uuid';
    CREATE FUNCTION public.is_platform_admin() RETURNS boolean
      LANGUAGE sql STABLE AS 'SELECT false';
    CREATE TABLE public.tenants (id uuid PRIMARY KEY);
    CREATE TABLE public.organizations (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL REFERENCES public.tenants(id)
    );
    CREATE TABLE public.students (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL REFERENCES public.tenants(id),
      organization_id uuid NOT NULL REFERENCES public.organizations(id),
      deleted_at timestamptz
    );
    CREATE TABLE public.staff (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL REFERENCES public.tenants(id),
      organization_id uuid NOT NULL REFERENCES public.organizations(id),
      deleted_at timestamptz
    );
    CREATE TABLE public.boarding_houses (
      id uuid PRIMARY KEY,
      tenant_id uuid NOT NULL REFERENCES public.tenants(id),
      warden_id uuid,
      capacity integer NOT NULL DEFAULT 10
    );
    CREATE TABLE public.boarding_house_allocations (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES public.tenants(id),
      student_id uuid NOT NULL REFERENCES public.students(id),
      boarding_house_id uuid NOT NULL REFERENCES public.boarding_houses(id),
      academic_year_id uuid,
      status text NOT NULL DEFAULT 'pending'
    );
    CREATE TABLE public.hostel_attendance (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES public.tenants(id),
      student_id uuid NOT NULL REFERENCES public.students(id),
      date date NOT NULL DEFAULT CURRENT_DATE,
      status text NOT NULL DEFAULT 'present'
    );
    CREATE TABLE public.meal_plans (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES public.tenants(id),
      organization_id uuid REFERENCES public.organizations(id),
      date date NOT NULL,
      meal_type text NOT NULL,
      main_course text NOT NULL
    );
    CREATE UNIQUE INDEX meal_plans_tenant_id_date_meal_type_key
      ON public.meal_plans (tenant_id, date, meal_type);
    CREATE TABLE public.kitchen_inventory (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES public.tenants(id),
      organization_id uuid REFERENCES public.organizations(id),
      name text NOT NULL
    );
    CREATE TABLE public.food_orders (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL REFERENCES public.tenants(id),
      organization_id uuid REFERENCES public.organizations(id),
      status text NOT NULL DEFAULT 'pending'
    );
  `);
}

async function seededDb() {
  const db = new PGlite();
  await schema(db);
  await db.exec(`
    INSERT INTO public.tenants VALUES
      ('${ids.tenant}'), ('${ids.singleTenant}');
    INSERT INTO public.organizations VALUES
      ('${ids.schoolA}', '${ids.tenant}'),
      ('${ids.schoolB}', '${ids.tenant}'),
      ('${ids.singleSchool}', '${ids.singleTenant}');
    INSERT INTO public.students VALUES
      ('${ids.studentA}', '${ids.tenant}', '${ids.schoolA}'),
      ('${ids.studentB}', '${ids.tenant}', '${ids.schoolB}');
    INSERT INTO public.staff VALUES
      ('${ids.staffA}', '${ids.tenant}', '${ids.schoolA}', NULL);
    INSERT INTO public.boarding_houses VALUES
      ('${ids.houseA}', '${ids.tenant}', '${ids.staffA}', 10),
      ('${ids.houseB}', '${ids.tenant}', NULL, 10),
      ('${ids.singleHouse}', '${ids.singleTenant}', NULL, 10);
    INSERT INTO public.boarding_house_allocations
      (tenant_id, student_id, boarding_house_id, academic_year_id)
    VALUES
      ('${ids.tenant}', '${ids.studentA}', '${ids.houseA}', '${ids.year}'),
      ('${ids.tenant}', '${ids.studentB}', '${ids.houseB}', '${ids.year}');
    INSERT INTO public.hostel_attendance (tenant_id, student_id) VALUES
      ('${ids.tenant}', '${ids.studentA}'),
      ('${ids.tenant}', '${ids.studentB}');
  `);
  return db;
}

test('R123 backfills raw warden ownership without widening same-tenant schools', async () => {
  const db = await seededDb();
  try {
    await db.exec(await readFile(migrationPath, 'utf8'));
    const houses = await db.query(`
      SELECT id::text, organization_id::text
      FROM public.boarding_houses ORDER BY id
    `);
    assert.deepEqual(houses.rows, [
      { id: ids.houseA, organization_id: ids.schoolA },
      { id: ids.houseB, organization_id: ids.schoolB },
      { id: ids.singleHouse, organization_id: ids.singleSchool },
    ]);
    const allocations = await db.query(`
      SELECT student_id::text, organization_id::text
      FROM public.boarding_house_allocations ORDER BY student_id
    `);
    assert.deepEqual(allocations.rows, [
      { student_id: ids.studentA, organization_id: ids.schoolA },
      { student_id: ids.studentB, organization_id: ids.schoolB },
    ]);
    const attendance = await db.query(`
      SELECT student_id::text, organization_id::text
      FROM public.hostel_attendance ORDER BY student_id
    `);
    assert.deepEqual(attendance.rows, allocations.rows);
  } finally {
    await db.close();
  }
});

test('R123 database constraints reject cross-school raw warden rows', async () => {
  const db = await seededDb();
  try {
    await db.exec(await readFile(migrationPath, 'utf8'));
    await assert.rejects(
      db.query(
        `INSERT INTO public.boarding_house_allocations
          (tenant_id, organization_id, student_id, boarding_house_id,
           academic_year_id)
         VALUES ($1, $2, $3, $4, $5)`,
        [ids.tenant, ids.schoolA, ids.studentB, ids.houseA, ids.year],
      ),
      (error) => error.code === '23514',
    );
    await assert.rejects(
      db.query(
        `INSERT INTO public.hostel_attendance
          (tenant_id, organization_id, student_id)
         VALUES ($1, $2, $3)`,
        [ids.tenant, ids.schoolA, ids.studentB],
      ),
      (error) => error.code === '23514',
    );
    await db.query(
      `INSERT INTO public.boarding_house_allocations
        (tenant_id, organization_id, student_id, boarding_house_id,
         academic_year_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [ids.tenant, ids.schoolA, ids.studentA, ids.houseA, ids.year],
    );
  } finally {
    await db.close();
  }
});

test('R123 migration-first triggers keep legacy writes scoped while columns expand nullable', async () => {
  const db = await seededDb();
  try {
    await db.exec(await readFile(migrationPath, 'utf8'));
    await db.query(
      `INSERT INTO public.boarding_house_allocations
        (tenant_id, student_id, boarding_house_id, academic_year_id)
       VALUES ($1, $2, $3, $4)`,
      [ids.tenant, ids.studentA, ids.houseA, ids.year],
    );
    await db.query(
      `INSERT INTO public.hostel_attendance (tenant_id, student_id, date)
       VALUES ($1, $2, '2026-09-03')`,
      [ids.tenant, ids.studentA],
    );
    await db.query(
      `INSERT INTO public.boarding_houses (id, tenant_id, capacity)
       VALUES ($1, $2, 12)`,
      [ids.legacyHouse, ids.singleTenant],
    );

    const legacyRows = await db.query(`
      SELECT organization_id::text FROM public.boarding_house_allocations
      WHERE tenant_id = '${ids.tenant}' AND student_id = '${ids.studentA}'
      ORDER BY id DESC LIMIT 1
    `);
    assert.equal(legacyRows.rows[0].organization_id, ids.schoolA);
    const attendance = await db.query(`
      SELECT organization_id::text FROM public.hostel_attendance
      WHERE student_id = '${ids.studentA}' AND date = '2026-09-03'
    `);
    assert.equal(attendance.rows[0].organization_id, ids.schoolA);
    const house = await db.query(
      `SELECT organization_id::text FROM public.boarding_houses WHERE id = $1`,
      [ids.legacyHouse],
    );
    assert.equal(house.rows[0].organization_id, ids.singleSchool);

    const columns = await db.query(`
      SELECT table_name, is_nullable FROM information_schema.columns
      WHERE table_schema = 'public' AND column_name = 'organization_id'
        AND table_name IN (
          'boarding_houses', 'boarding_house_allocations', 'hostel_attendance'
        )
      ORDER BY table_name
    `);
    assert.ok(columns.rows.every((column) => column.is_nullable === 'YES'));
  } finally {
    await db.close();
  }
});

test('R123 migration-first triggers reject a stale legacy write after student soft-delete', async () => {
  const db = await seededDb();
  try {
    await db.exec(await readFile(migrationPath, 'utf8'));

    // PGlite is deliberately single-user, so model the dangerous two-session
    // ordering explicitly: the old application observes a live student, a
    // concurrent remover commits, then that stale application request writes.
    // The function-definition assertions below pin the row lock that makes the
    // same ordering serialize correctly on multi-connection PostgreSQL.
    const stalePreflight = await db.query(
      `SELECT id FROM public.students
       WHERE id = $1 AND tenant_id = $2 AND deleted_at IS NULL`,
      [ids.studentA, ids.tenant],
    );
    assert.equal(stalePreflight.rows.length, 1);
    await db.query(
      `UPDATE public.students SET deleted_at = now() WHERE id = $1`,
      [ids.studentA],
    );

    await assert.rejects(
      db.query(
        `INSERT INTO public.hostel_attendance
          (tenant_id, student_id, date, status)
         VALUES ($1, $2, '2026-09-04', 'present')`,
        [ids.tenant, ids.studentA],
      ),
      (error) => error.code === '23503',
    );
    await assert.rejects(
      db.query(
        `INSERT INTO public.boarding_house_allocations
          (tenant_id, student_id, boarding_house_id, academic_year_id)
         VALUES ($1, $2, $3, $4)`,
        [ids.tenant, ids.studentA, ids.houseA, ids.year],
      ),
      (error) => error.code === '23503',
    );

    const functions = await db.query(`
      SELECT proname, pg_get_functiondef(oid) AS definition
      FROM pg_proc
      WHERE pronamespace = 'public'::regnamespace
        AND proname IN (
          'set_boarding_allocation_organization',
          'set_hostel_attendance_organization'
        )
      ORDER BY proname
    `);
    assert.equal(functions.rows.length, 2);
    for (const { definition } of functions.rows) {
      assert.match(definition, /student\.deleted_at IS NULL/i);
      assert.match(definition, /FOR UPDATE/i);
    }
  } finally {
    await db.close();
  }
});

test('R123 meal defaults yield to school overrides in both creation orders', async () => {
  const db = await seededDb();
  try {
    await db.exec(await readFile(migrationPath, 'utf8'));
    const insert = (organizationId, date) =>
      db.query(
        `INSERT INTO public.${
          organizationId ? 'meal_plan_school_overrides' : 'meal_plans'
        }
          (tenant_id, organization_id, date, meal_type, main_course)
         VALUES ($1, $2, $3, 'lunch', $4)`,
        [
          ids.tenant,
          organizationId,
          date,
          organizationId ? 'School menu' : 'Global menu',
        ],
      );

    // Global first, then override.
    await insert(null, '2026-09-02');
    await insert(ids.schoolA, '2026-09-02');
    // Override first, then global.
    await insert(ids.schoolA, '2026-09-03');
    await insert(null, '2026-09-03');
    await assert.rejects(insert(ids.schoolA, '2026-09-02'), /unique|duplicate/i);
    await assert.rejects(insert(null, '2026-09-03'), /unique|duplicate/i);

    // The pre-cutover application names this exact conflict target. It must
    // remain valid while old instances drain after a migration-first deploy.
    const legacy = await db.query(
      `INSERT INTO public.meal_plans
        (tenant_id, date, meal_type, main_course)
       VALUES ($1, '2026-09-04', 'dinner', 'Legacy menu')
       ON CONFLICT (tenant_id, date, meal_type) DO NOTHING
       RETURNING id`,
      [ids.tenant],
    );
    assert.equal(legacy.rows.length, 1);
    const retry = await db.query(
      `INSERT INTO public.meal_plans
        (tenant_id, date, meal_type, main_course)
       VALUES ($1, '2026-09-04', 'dinner', 'Legacy retry')
       ON CONFLICT (tenant_id, date, meal_type) DO NOTHING
       RETURNING id`,
      [ids.tenant],
    );
    assert.equal(retry.rows.length, 0);

    const rows = await db.query(`
      WITH authorized_organizations(organization_id) AS (
        VALUES ('${ids.schoolA}'::uuid), ('${ids.schoolB}'::uuid)
      ), effective AS (
        SELECT meal.date, meal.organization_id,
          meal.organization_id AS effective_organization_id
        FROM (
          SELECT * FROM public.meal_plans
          UNION ALL
          SELECT * FROM public.meal_plan_school_overrides
        ) meal
        JOIN authorized_organizations authorized
          ON authorized.organization_id = meal.organization_id
        WHERE meal.tenant_id = '${ids.tenant}' AND meal.meal_type = 'lunch'
        UNION ALL
        SELECT meal.date, meal.organization_id,
          authorized.organization_id AS effective_organization_id
        FROM (
          SELECT * FROM public.meal_plans
          UNION ALL
          SELECT * FROM public.meal_plan_school_overrides
        ) meal
        CROSS JOIN authorized_organizations authorized
        WHERE meal.tenant_id = '${ids.tenant}' AND meal.meal_type = 'lunch'
          AND meal.organization_id IS NULL
          AND NOT EXISTS (
            SELECT 1 FROM public.meal_plan_school_overrides school_override
            WHERE school_override.tenant_id = meal.tenant_id
              AND school_override.organization_id = authorized.organization_id
              AND school_override.date = meal.date
              AND school_override.meal_type = meal.meal_type
          )
      )
      SELECT date::text, organization_id::text,
        effective_organization_id::text
      FROM effective ORDER BY date, effective_organization_id
    `);
    assert.deepEqual(rows.rows, [
      {
        date: '2026-09-02',
        organization_id: ids.schoolA,
        effective_organization_id: ids.schoolA,
      },
      {
        date: '2026-09-02',
        organization_id: null,
        effective_organization_id: ids.schoolB,
      },
      {
        date: '2026-09-03',
        organization_id: ids.schoolA,
        effective_organization_id: ids.schoolA,
      },
      {
        date: '2026-09-03',
        organization_id: null,
        effective_organization_id: ids.schoolB,
      },
    ]);
    const security = await db.query(`
      SELECT relrowsecurity,
        has_table_privilege('authenticated',
          'public.meal_plan_school_overrides', 'SELECT') AS authenticated_read,
        has_table_privilege('service_role',
          'public.meal_plan_school_overrides', 'SELECT') AS service_read
      FROM pg_class
      WHERE oid = 'public.meal_plan_school_overrides'::regclass
    `);
    assert.deepEqual(security.rows, [
      {
        relrowsecurity: true,
        authenticated_read: false,
        service_read: true,
      },
    ]);
    await assert.rejects(
      db.query(
        `INSERT INTO public.meal_plan_school_overrides
          (tenant_id, organization_id, date, meal_type, main_course)
         VALUES ($1, $2, '2026-09-05', 'lunch', 'Foreign menu')`,
        [ids.singleTenant, ids.schoolA],
      ),
      (error) => error.code === '23503',
    );
    await assert.rejects(
      db.query(
        `INSERT INTO public.kitchen_inventory
          (tenant_id, organization_id, name) VALUES ($1, $2, 'Rice')`,
        [ids.singleTenant, ids.schoolA],
      ),
      (error) => error.code === '23503',
    );
  } finally {
    await db.close();
  }
});

test('R123 aborts rather than inventing an owner for an empty multi-school house', async () => {
  const db = new PGlite();
  try {
    await schema(db);
    await db.exec(`
      INSERT INTO public.tenants VALUES ('${ids.tenant}');
      INSERT INTO public.organizations VALUES
        ('${ids.schoolA}', '${ids.tenant}'),
        ('${ids.schoolB}', '${ids.tenant}');
      INSERT INTO public.boarding_houses
        (id, tenant_id, warden_id)
      VALUES ('${ids.houseA}', '${ids.tenant}', NULL);
    `);
    await assert.rejects(
      db.exec(await readFile(migrationPath, 'utf8')),
      /boarding house organization ownership is ambiguous/,
    );
    await db.exec('ROLLBACK');
    const columns = await db.query(`
      SELECT column_name FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'boarding_houses'
        AND column_name = 'organization_id'
    `);
    assert.deepEqual(columns.rows, []);
  } finally {
    await db.close();
  }
});
