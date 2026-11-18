import { execFileSync } from 'child_process';
import { readFileSync } from 'fs';
import { join } from 'path';
import type { Prisma } from '@prisma/client';
import { JobReaperService } from './job-reaper.service';

// SCALE-4 (INV-SCALE-003): the lease reaper's REAL statement, replayed against
// PGlite with the dead-letter migration applied. A reclaimed job whose budget
// is exhausted must land in the dead-letter state; one with budget left, a
// dispatching job (indeterminate) and a cancelled schedule run must not.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { PGlite } = require('@electric-sql/pglite') as typeof import('@electric-sql/pglite');

const MIGRATION = join(
  __dirname,
  '../../../supabase/migrations/20261118151000_scale_job_queue_dead_letter.sql',
);
const RUNNER = join(__dirname, 'scale-pglite-runner.mjs');

type Step = { sql: string; values?: unknown[] };
type Result = { rows?: Record<string, unknown>[]; error?: string };

/** Executes the steps in one fresh PGlite (child process; see the runner). */
function run(steps: Step[]): Result[] {
  const out = execFileSync(process.execPath, [RUNNER], {
    input: JSON.stringify(steps),
    cwd: join(__dirname, '../../..'),
  });
  return JSON.parse(out.toString()) as Result[];
}

const SCHEMA = `
  CREATE TABLE public.job_schedule_runs (id uuid PRIMARY KEY, status text NOT NULL);
  CREATE TABLE public.job_queue (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), queue text NOT NULL, name text NOT NULL,
    payload jsonb NOT NULL DEFAULT '{}', status text NOT NULL DEFAULT 'pending',
    attempts int NOT NULL DEFAULT 0, max_attempts int NOT NULL DEFAULT 3,
    run_after timestamptz NOT NULL DEFAULT now(), locked_at timestamptz, last_error text,
    tenant_id uuid, updated_at timestamptz DEFAULT now(), lease_token uuid,
    lease_expires_at timestamptz, claimed_by text, effect_id uuid, effect_state text,
    schedule_run_id uuid,
    CONSTRAINT job_queue_status_check CHECK (status IN ('pending','processing','dispatching','completed','failed','blocked','cancelled')));
`;

/** The reaper's exact statement, captured from JobReaperService.reclaimOrphaned. */
async function reaperStatement(): Promise<Step> {
  let captured: Prisma.Sql | undefined;
  const prisma = {
    $queryRaw: async (q: Prisma.Sql) => {
      captured = q;
      return [];
    },
  };
  await new JobReaperService(prisma as never, { captureException: () => undefined } as never).reclaimOrphaned();
  const q = captured as Prisma.Sql;
  return { sql: q.text, values: q.values.map((v) => (v instanceof Date ? v.toISOString() : v)) };
}

describe('SCALE-4 dead-letter state through the lease reaper (PGlite)', () => {
  const migration = readFileSync(MIGRATION, 'utf8');

  it('SCALE-4-dead-letter-reaper: only an exhausted, non-dispatching, non-cancelled job is dead-lettered', async () => {
    const results = run([
      { sql: SCHEMA },
      { sql: migration },
      {
        sql: `
        INSERT INTO public.job_schedule_runs VALUES ('00000000-0000-4000-8000-0000000000c1', 'cancelled');
        INSERT INTO public.job_queue (id, queue, name, status, attempts, max_attempts, lease_expires_at, schedule_run_id) VALUES
          ('00000000-0000-4000-8000-000000000001', 'report', 'exhausted', 'processing', 2, 3, now() - interval '1 minute', NULL),
          ('00000000-0000-4000-8000-000000000002', 'report', 'budget-left', 'processing', 0, 3, now() - interval '1 minute', NULL),
          ('00000000-0000-4000-8000-000000000003', 'email', 'dispatching', 'dispatching', 2, 3, now() - interval '1 minute', NULL),
          ('00000000-0000-4000-8000-000000000004', 'report', 'cancelled', 'processing', 2, 3, now() - interval '1 minute', '00000000-0000-4000-8000-0000000000c1');`,
      },
      await reaperStatement(),
      {
        sql: `SELECT name, status, dead_letter_reason, dead_lettered_at IS NOT NULL AS dead FROM public.job_queue ORDER BY name`,
        values: [],
      },
    ]);
    expect(results.map((r, i) => (r.error ? `${i}:${r.error}` : null)).filter(Boolean)).toEqual([]);
    expect(results[3].rows).toHaveLength(4);
    expect(results[4].rows).toEqual([
      { name: 'budget-left', status: 'pending', dead_letter_reason: null, dead: false },
      { name: 'cancelled', status: 'cancelled', dead_letter_reason: null, dead: false },
      { name: 'dispatching', status: 'dispatching', dead_letter_reason: null, dead: false },
      { name: 'exhausted', status: 'failed', dead_letter_reason: 'MAX_ATTEMPTS_EXHAUSTED', dead: true },
    ]);
  });

  it('SCALE-4-dead-letter-shape: the state cannot be stamped on a live job or with an open reason', () => {
    const results = run([
      { sql: SCHEMA },
      { sql: migration },
      {
        sql: `INSERT INTO public.job_queue (queue, name, status, dead_lettered_at, dead_letter_reason)
              VALUES ('report', 'x', 'pending', now(), 'MAX_ATTEMPTS_EXHAUSTED')`,
      },
      {
        sql: `INSERT INTO public.job_queue (queue, name, status, dead_lettered_at, dead_letter_reason)
              VALUES ('report', 'x', 'failed', now(), 'BECAUSE')`,
      },
      {
        sql: `INSERT INTO public.job_queue (queue, name, status, dead_lettered_at, dead_letter_reason)
              VALUES ('report', 'x', 'failed', now(), 'MAX_ATTEMPTS_EXHAUSTED')`,
      },
    ]);
    expect(results[2].error).toMatch(/job_queue_dead_letter_shape/);
    expect(results[3].error).toMatch(/job_queue_dead_letter_shape/);
    expect(results[4].error).toBeUndefined();
  });
});
