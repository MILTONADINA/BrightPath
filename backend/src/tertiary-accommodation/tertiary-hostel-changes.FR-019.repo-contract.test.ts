/**
 * Feature 06 FR-019: what the database itself refuses, run against the real
 * migration on PGlite (no server).
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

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
CREATE TABLE public.hostel_allocations (id uuid PRIMARY KEY);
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

const run = (text: string) =>
  execFileSync(
    process.execPath,
    [join(__dirname, '../settings/admission-number.SEC-050.pglite-runner.mjs')],
    {
      input: JSON.stringify({ ddl, statements: [{ text, values: [] }] }),
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout: 240_000,
    },
  ).toString();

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
