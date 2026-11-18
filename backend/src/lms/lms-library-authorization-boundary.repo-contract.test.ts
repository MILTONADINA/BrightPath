import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { admitLmsMigrations } from './lms-migration-admission.helper';

const MIGRATIONS_DIR = resolve(
  __dirname,
  '..',
  '..',
  '..',
  'supabase',
  'migrations',
);

describe('BPB-LMS-CONTENT D3 server primitives', () => {
  it('BP-BLUEPRINT-0628-AC-001: Draft a migration exposing answer keys and moderation evidence in the ordinary LMS row', () => {
    const chain = readdirSync(MIGRATIONS_DIR)
      .filter((name) => name.endsWith('.sql'))
      .map((name) => ({
        name,
        sql: readFileSync(join(MIGRATIONS_DIR, name), 'utf8'),
      }));
    expect(admitLmsMigrations(chain).admitted).toBe(true);
    const draft = admitLmsMigrations([
      ...chain,
      {
        name: '20261110999999_draft.sql',
        sql: 'CREATE TABLE public.lms_marks (id uuid PRIMARY KEY, answer_key text, moderation_evidence text, created_at timestamptz, updated_at timestamptz);',
      },
    ]);
    expect(draft.admitted).toBe(false);
    expect(
      draft.findings.find((f) => f.table === 'lms_marks')?.missing,
    ).toEqual(
      expect.arrayContaining([
        'scope:tenant_id',
        'scope:organization_id',
        'rls',
        'policy',
        'provenance',
        'partition:lms_answer_key_partitions',
        'partition:lms_moderation_partitions',
      ]),
    );
  });
});
