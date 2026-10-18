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
  '20260822143000_r122_exam_and_reminder_claim_uniqueness.sql',
);
const migration = await readFile(migrationPath, 'utf8');

const ids = {
  tenantA: '10000000-0000-4000-8000-000000000001',
  tenantB: '10000000-0000-4000-8000-000000000002',
  period: '20000000-0000-4000-8000-000000000001',
  registration: '30000000-0000-4000-8000-000000000001',
  offering: '40000000-0000-4000-8000-000000000001',
  invoice: '50000000-0000-4000-8000-000000000001',
  student: '60000000-0000-4000-8000-000000000001',
};

async function database() {
  const db = new PGlite();
  await db.exec(`
    CREATE TABLE public.university_exam_registrations (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL,
      exam_period_id uuid,
      course_registration_id uuid
    );
    CREATE TABLE public.university_exam_timetable (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL,
      exam_period_id uuid,
      course_offering_id uuid
    );
    CREATE TABLE public.fee_reminder_logs (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      tenant_id uuid NOT NULL,
      invoice_id uuid,
      student_id uuid,
      channel text NOT NULL,
      status text
    );
  `);
  return db;
}

test('R122 database arbitrates exam natural keys and queued reminder claims', async () => {
  const db = await database();
  try {
    await db.exec(migration);
    await db.exec(migration);

    await db.exec(`
      INSERT INTO public.university_exam_registrations
        (tenant_id, exam_period_id, course_registration_id)
      VALUES ('${ids.tenantA}', '${ids.period}', '${ids.registration}');
      INSERT INTO public.university_exam_timetable
        (tenant_id, exam_period_id, course_offering_id)
      VALUES ('${ids.tenantA}', '${ids.period}', '${ids.offering}');
      INSERT INTO public.fee_reminder_logs
        (tenant_id, invoice_id, student_id, channel, status)
      VALUES (
        '${ids.tenantA}', '${ids.invoice}', '${ids.student}', 'email', 'queued'
      );
    `);

    await assert.rejects(
      db.exec(`INSERT INTO public.university_exam_registrations
        (tenant_id, exam_period_id, course_registration_id)
        VALUES ('${ids.tenantA}', '${ids.period}', '${ids.registration}')`),
      (error) => error.code === '23505',
    );
    await assert.rejects(
      db.exec(`INSERT INTO public.university_exam_timetable
        (tenant_id, exam_period_id, course_offering_id)
        VALUES ('${ids.tenantA}', '${ids.period}', '${ids.offering}')`),
      (error) => error.code === '23505',
    );
    await assert.rejects(
      db.exec(`INSERT INTO public.fee_reminder_logs
        (tenant_id, invoice_id, student_id, channel, status)
        VALUES (
          '${ids.tenantA}', '${ids.invoice}', '${ids.student}', 'email', 'queued'
        )`),
      (error) => error.code === '23505',
    );

    // Tenant isolation is part of each key, and completed reminders do not
    // prevent a later deliberate claim.
    await db.exec(`
      INSERT INTO public.university_exam_registrations
        (tenant_id, exam_period_id, course_registration_id)
      VALUES ('${ids.tenantB}', '${ids.period}', '${ids.registration}');
      UPDATE public.fee_reminder_logs SET status = 'sent';
      INSERT INTO public.fee_reminder_logs
        (tenant_id, invoice_id, student_id, channel, status)
      VALUES (
        '${ids.tenantA}', '${ids.invoice}', '${ids.student}', 'email', 'queued'
      );
    `);
  } finally {
    await db.close();
  }
});

test('R122 migration refuses ambiguous pre-existing duplicates', async () => {
  const db = await database();
  try {
    await db.exec(`
      INSERT INTO public.university_exam_timetable
        (tenant_id, exam_period_id, course_offering_id)
      VALUES
        ('${ids.tenantA}', '${ids.period}', '${ids.offering}'),
        ('${ids.tenantA}', '${ids.period}', '${ids.offering}');
    `);
    await assert.rejects(
      db.exec(migration),
      /duplicate university exam timetable rows block R122 unique index/,
    );
  } finally {
    await db.close();
  }
});
