// Moved from backend/src/queues/scale-job-dead-letter.pglite.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
// Enforces INV-SCALE-003 (cited by the original spec) under INV-VERIFY-010 gate [83].
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { describe, expect, it, test } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/queues");
import { execFileSync } from 'child_process';
import { readFileSync } from 'fs';
import { join } from 'path';
const MIGRATION = join(__dirname, '../../../supabase/migrations/20261118151000_scale_job_queue_dead_letter.sql');
const RUNNER = join(__dirname, 'scale-pglite-runner.mjs');
/** Executes the steps in one fresh PGlite (child process; see the runner). */
function run(steps) {
    const out = execFileSync(process.execPath, [RUNNER], {
        input: JSON.stringify(steps),
        cwd: join(__dirname, '../../..'),
    });
    return JSON.parse(out.toString());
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
const migration = readFileSync(MIGRATION, 'utf8');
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
