/**
 * Feature 06 FR-019: what the database itself refuses, run against the real
 * migration on PGlite (no server).
 */
import type { Prisma } from '@prisma/client';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { releaseStudentMemberships } from '../students/student-membership-release.helper';

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const [TENANT, SCHOOL, HOSTEL, AUTHOR, EDITOR, OTHER, CHANGE] = [
  1, 2, 3, 4, 5, 6, 7,
].map(id);

const migration = readFileSync(
  join(
    __dirname,
    '../../../supabase/migrations/20261230020700_tertiary_hostel_changes.sql',
  ),
  'utf8',
);

/** The columns of the earlier tables that the migration reads. */
const ddl = `
CREATE ROLE anon; CREATE ROLE authenticated;
CREATE TABLE public.tenants (id uuid PRIMARY KEY);
CREATE TABLE public.organizations (tenant_id uuid, id uuid, UNIQUE (tenant_id, id));
CREATE TABLE public.university_hostels (
  id uuid PRIMARY KEY, tenant_id uuid, organization_id uuid,
  drafted_by uuid, approved_by uuid);
CREATE TABLE public.hostel_allocations (
  id uuid PRIMARY KEY, tenant_id uuid, semester_id uuid,
  stay_starts_on date, stay_ends_on date);
CREATE TABLE public.semesters (
  id uuid, tenant_id uuid, start_date date, end_date date);
INSERT INTO public.tenants VALUES ('${TENANT}');
INSERT INTO public.organizations VALUES ('${TENANT}', '${SCHOOL}');
INSERT INTO public.university_hostels
  VALUES ('${HOSTEL}', '${TENANT}', '${SCHOOL}', '${AUTHOR}', NULL);
${migration}
INSERT INTO public.hostel_authors (tenant_id, organization_id, hostel_id, author_id)
  VALUES ('${TENANT}', '${SCHOOL}', '${HOSTEL}', '${EDITOR}');
INSERT INTO public.hostel_changes (id, tenant_id, organization_id, hostel_id,
  kind, fact, base_version, proposed_by)
  VALUES ('${CHANGE}', '${TENANT}', '${SCHOOL}', '${HOSTEL}', 'retire', 'status',
  0, '${AUTHOR}');
`;

const execute = (schema: string, statements: unknown[]) =>
  execFileSync(
    process.execPath,
    [join(__dirname, '../settings/admission-number.SEC-050.pglite-runner.mjs')],
    {
      input: JSON.stringify({ ddl: schema, statements }),
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout: 240_000,
    },
  ).toString();

const run = (text: string) => execute(ddl, [{ text, values: [] }]);

describe('FR-019 the database keeps the two-person rule', () => {
  it('keeps authors and proposals: no edit and no delete', () => {
    for (const text of [
      `UPDATE public.hostel_authors SET author_id = '${OTHER}'`,
      'DELETE FROM public.hostel_authors',
    ]) {
      expect(() => run(text)).toThrow('hostel authors are never changed');
    }
    expect(() => run('DELETE FROM public.hostel_changes')).toThrow(
      'a hostel change is decided once',
    );
  });

  it('refuses an approval by anybody who authored the draft', () => {
    const approve = (who: string) =>
      `UPDATE public.university_hostels SET approved_by = '${who}'
       WHERE id = '${HOSTEL}' RETURNING approved_by`;
    // The drafter of before the table, and a later editor.
    for (const who of [AUTHOR, EDITOR]) {
      expect(() => run(approve(who))).toThrow('an author cannot approve');
    }
    expect(run(approve(OTHER))).toContain(OTHER);
  });
});

describe('FR-019 the withdrawal statement runs on PostgreSQL', () => {
  it('ends the stays of the learner and frees the occupant count', async () => {
    const statements: Prisma.Sql[] = [];
    const zero = { updateMany: () => Promise.resolve({ count: 0 }) };
    await releaseStudentMemberships(
      {
        bed_allocations: zero,
        transport_assignments: zero,
        club_memberships: zero,
        student_house_assignments: zero,
        transport_trip_assignments: zero,
        audit_logs: { create: () => Promise.resolve({}) },
        $executeRaw: () => Promise.resolve(0),
        $queryRaw: (sql: Prisma.Sql) => {
          if (sql?.strings) statements.push(sql);
          return Promise.resolve([]);
        },
      } as never,
      { studentId: AUTHOR, tenantId: TENANT, day: new Date(), now: new Date() },
    );
    const stay = statements.find((sql) =>
      sql.text.includes('public.hostel_allocations'),
    ) as Prisma.Sql;
    const tables = `
      CREATE TABLE public.student_program_enrollments (
        id uuid, tenant_id uuid, student_id uuid);
      CREATE TABLE public.hostel_rooms (
        id uuid, tenant_id uuid, current_occupants integer,
        updated_at timestamptz);
      CREATE TABLE public.hostel_allocations (
        tenant_id uuid, hostel_room_id uuid,
        student_program_enrollment_id uuid, status varchar(50),
        check_out_date date, bed_number varchar(50), updated_at timestamptz,
        id uuid, check_in_date date);
      CREATE TABLE public.university_hostels (
        id uuid, tenant_id uuid, current_occupancy integer,
        updated_at timestamptz);
      CREATE TABLE public.invoices (
        id uuid, tenant_id uuid, student_id uuid, invoice_number text,
        status text, deleted_at timestamptz);
      INSERT INTO public.student_program_enrollments
        VALUES ('${EDITOR}', '${TENANT}', '${AUTHOR}');
      ALTER TABLE public.hostel_rooms ADD COLUMN hostel_id uuid;
      INSERT INTO public.hostel_rooms
        VALUES ('${HOSTEL}', '${TENANT}', 1, now(), '${EDITOR}');
      INSERT INTO public.university_hostels
        VALUES ('${EDITOR}', '${TENANT}', 1, now());
      INSERT INTO public.hostel_allocations VALUES
        ('${TENANT}', '${HOSTEL}', '${EDITOR}', 'checked_in', NULL, 'A', now(), '${HOSTEL}', '2026-01-10'),
        ('${TENANT}', '${HOSTEL}', '${EDITOR}', 'allocated', NULL, 'B', now(), '${EDITOR}', NULL),
        ('${TENANT}', '${HOSTEL}', '${EDITOR}', 'allocated', NULL, 'C', now(), '${AUTHOR}', NULL);
      INSERT INTO public.invoices
        VALUES ('${EDITOR}', '${TENANT}', '${AUTHOR}', 'ACC-${AUTHOR}-1', 'pending', NULL);`;
    const after = execute(tables, [
      { text: stay.text, values: stay.values },
      {
        text: `SELECT a.bed_number, a.status, r.current_occupants, h.current_occupancy
               FROM public.hostel_allocations a
               JOIN public.hostel_rooms r ON r.id = a.hostel_room_id
               JOIN public.university_hostels h ON h.id = r.hostel_id
               ORDER BY a.status, a.bed_number`,
        values: [],
      },
    ]);
    const freed = { current_occupants: 0, current_occupancy: 0 };
    // The billed stay (C) ends on the day and is never cancelled (FR-016).
    expect(JSON.parse(after)).toEqual([
      { bed_number: null, status: 'cancelled', ...freed },
      { bed_number: 'A', status: 'checked_out', ...freed },
      { bed_number: 'C', status: 'checked_out', ...freed },
    ]);
  });
});
