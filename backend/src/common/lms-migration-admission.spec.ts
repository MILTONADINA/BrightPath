import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  LMS_ADMISSION_CUTOFF,
  LMS_PARTITION_TABLES,
  admitLmsMigrations,
  protectedPartitionFor,
  type LmsMigrationFile,
} from '../lms/lms-migration-admission.helper';

const MIGRATIONS = resolve(
  __dirname,
  '..',
  '..',
  '..',
  'supabase',
  'migrations',
);

function realChain(): LmsMigrationFile[] {
  return readdirSync(MIGRATIONS)
    .filter((name) => name.endsWith('.sql'))
    .map((name) => ({
      name,
      sql: readFileSync(join(MIGRATIONS, name), 'utf8'),
    }));
}

const AFTER_CUTOFF = '20261110999999_draft_lms_quiz.sql';

/** The real chain plus a draft migration, so the check sees the partitions too. */
const withDraft = (sql: string): LmsMigrationFile[] => [
  ...realChain(),
  { name: AFTER_CUTOFF, sql },
];

describe('lms migration admission (US-66.2 / FR-004)', () => {
  it('FR-004: the real migration chain is admitted, with all four partitions present', () => {
    const result = admitLmsMigrations(realChain());
    expect(result.findings).toEqual([]);
    expect(result.admitted).toBe(true);
    for (const table of Object.values(LMS_PARTITION_TABLES)) {
      expect(
        readFileSync(
          join(
            MIGRATIONS,
            '20261110124334_lms_content_publication_capability.sql',
          ),
          'utf8',
        ),
      ).toContain(`CREATE TABLE IF NOT EXISTS public.${table}`);
    }
  });

  it('US-66.2: an ordinary LMS row carrying answer_key and moderation_evidence, with no RLS, scope or provenance, is refused and every gap is named', () => {
    const result = admitLmsMigrations(
      withDraft(`
        CREATE TABLE public.lms_quiz_questions (
          id uuid PRIMARY KEY,
          prompt text NOT NULL,
          answer_key text,
          moderation_evidence jsonb,
          published_at timestamptz,
          created_at timestamptz DEFAULT now(),
          updated_at timestamptz DEFAULT now()
        );
      `),
    );
    expect(result.admitted).toBe(false);
    const finding = result.findings.find(
      (f) => f.table === 'lms_quiz_questions',
    );
    expect(finding?.missing).toEqual(
      expect.arrayContaining([
        'scope:tenant_id',
        'scope:organization_id',
        'rls',
        'policy',
        'provenance',
        'timestamp-authority',
        `partition:${LMS_PARTITION_TABLES.answer_key}`,
        `partition:${LMS_PARTITION_TABLES.moderation}`,
      ]),
    );
  });

  it('FR-004: a scoped, RLS-protected, provenance-carrying aggregate with no protected column is admitted', () => {
    const result = admitLmsMigrations(
      withDraft(`
        CREATE TABLE public.lms_quiz_attempts (
          id uuid PRIMARY KEY,
          tenant_id uuid NOT NULL,
          organization_id uuid NOT NULL,
          version_no integer NOT NULL,
          answer_key_ref uuid
        );
        ALTER TABLE public.lms_quiz_attempts ENABLE ROW LEVEL SECURITY;
        CREATE POLICY lms_quiz_attempts_deny ON public.lms_quiz_attempts
          FOR ALL TO anon USING (false);
      `),
    );
    // answer_key_ref is an opaque reference, but its name still tries to be the key.
    expect(result.findings.map((f) => f.table)).toEqual(['lms_quiz_attempts']);
    const clean = admitLmsMigrations(
      withDraft(`
        CREATE TABLE public.lms_quiz_attempts (
          id uuid PRIMARY KEY,
          tenant_id uuid NOT NULL,
          organization_id uuid NOT NULL,
          version_no integer NOT NULL,
          operation_id uuid NOT NULL,
          key_partition_ref uuid
        );
        ALTER TABLE public.lms_quiz_attempts ENABLE ROW LEVEL SECURITY;
        CREATE POLICY lms_quiz_attempts_deny ON public.lms_quiz_attempts
          FOR ALL TO anon USING (false);
      `),
    );
    expect(clean.admitted).toBe(true);
  });

  it('FR-004: generic created_at/updated_at never authorize publication or availability', () => {
    const result = admitLmsMigrations(
      withDraft(`
        CREATE TABLE public.lms_release_windows (
          id uuid PRIMARY KEY,
          tenant_id uuid NOT NULL,
          organization_id uuid NOT NULL,
          operation_id text NOT NULL,
          available_at timestamptz NOT NULL
        );
        ALTER TABLE public.lms_release_windows ENABLE ROW LEVEL SECURITY;
        CREATE POLICY lms_release_windows_deny ON public.lms_release_windows
          FOR ALL TO anon USING (false);
      `),
    );
    // operation_id alone is half of FR-004 provenance; the row has no version.
    expect(
      result.findings.find((f) => f.table === 'lms_release_windows'),
    ).toEqual({
      table: 'lms_release_windows',
      missing: ['provenance', 'timestamp-authority'],
    });
  });

  it('FR-004: a later migration that adds a protected column to an existing LMS table is refused', () => {
    const result = admitLmsMigrations(
      withDraft(
        'ALTER TABLE public.course_materials ADD COLUMN IF NOT EXISTS accommodation_notes text;',
      ),
    );
    expect(result.findings).toEqual([
      {
        table: 'course_materials',
        missing: [`partition:${LMS_PARTITION_TABLES.accommodation}`],
      },
    ]);
  });

  it('FR-004: a chain without the partition tables is refused naming each missing partition', () => {
    const result = admitLmsMigrations(
      realChain().filter(
        (file) =>
          file.name !== '20261110124334_lms_content_publication_capability.sql',
      ),
    );
    expect(result.admitted).toBe(false);
    expect(result.findings.map((f) => f.table).sort()).toEqual(
      Object.values(LMS_PARTITION_TABLES).sort(),
    );
    expect(result.findings[0].missing).toEqual(['partition-table-missing']);
  });

  it('FR-004: pre-existing LMS tables before the cutoff are baselined and never blocked', () => {
    expect(LMS_ADMISSION_CUTOFF < '20261110171436').toBe(true);
    const result = admitLmsMigrations([
      ...realChain(),
      {
        name: '20260101000000_legacy.sql',
        sql: 'CREATE TABLE public.lms_legacy_thing (id uuid PRIMARY KEY, answer_key text);',
      },
    ]);
    expect(result.findings).toEqual([]);
  });

  it('FR-004: protected column names map to their partition', () => {
    expect(protectedPartitionFor('answer_key')).toBe(
      LMS_PARTITION_TABLES.answer_key,
    );
    expect(protectedPartitionFor('correct_answers')).toBe(
      LMS_PARTITION_TABLES.answer_key,
    );
    expect(protectedPartitionFor('moderation_evidence')).toBe(
      LMS_PARTITION_TABLES.moderation,
    );
    expect(protectedPartitionFor('research_data')).toBe(
      LMS_PARTITION_TABLES.research,
    );
    expect(protectedPartitionFor('title')).toBeNull();
  });

  it('BP-BLUEPRINT-0628-AC-001: Draft a migration exposing answer keys and moderation evidence in the ordinary LMS row', () => {
    const result = admitLmsMigrations(
      withDraft(
        'CREATE TABLE public.lms_marking (id uuid PRIMARY KEY, answer_key text, moderation_evidence text, created_at timestamptz, updated_at timestamptz);',
      ),
    );
    expect(result.admitted).toBe(false);
    const missing = result.findings.find(
      (f) => f.table === 'lms_marking',
    )?.missing;
    expect(missing).toEqual(
      expect.arrayContaining([
        'scope:tenant_id',
        'scope:organization_id',
        'rls',
        'policy',
        'provenance',
        `partition:${LMS_PARTITION_TABLES.answer_key}`,
        `partition:${LMS_PARTITION_TABLES.moderation}`,
      ]),
    );
  });
});
