import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { admitLmsMigrations } from '../lms/lms-migration-admission.helper';

const MIGRATIONS = resolve(
  __dirname,
  '..',
  '..',
  '..',
  'supabase',
  'migrations',
);

describe('graph-lms-content acceptance', () => {
  it('BP-BLUEPRINT-0628-AC-001: Draft a migration exposing answer keys and moderation evidence in the ordinary LMS row', () => {
    const chain = readdirSync(MIGRATIONS)
      .filter((n) => n.endsWith('.sql'))
      .map((n) => ({
        name: n,
        sql: readFileSync(join(MIGRATIONS, n), 'utf8'),
      }));
    expect(admitLmsMigrations(chain).admitted).toBe(true);
    const bad = admitLmsMigrations([
      ...chain,
      {
        name: '20261110999998_bad.sql',
        sql: 'CREATE TABLE public.lms_x (id uuid, answer_key text, moderation_evidence text);',
      },
    ]);
    expect(bad.findings.find((f) => f.table === 'lms_x')?.missing).toEqual(
      expect.arrayContaining([
        'scope:tenant_id',
        'rls',
        'provenance',
        'partition:lms_answer_key_partitions',
        'partition:lms_moderation_partitions',
      ]),
    );
    // mutation proof: dropping the partition tables from the chain is itself refused
    const withoutPartitions = chain.filter(
      (f) => !f.name.includes('lms_content_publication_capability'),
    );
    expect(admitLmsMigrations(withoutPartitions).admitted).toBe(false);
  });
});
