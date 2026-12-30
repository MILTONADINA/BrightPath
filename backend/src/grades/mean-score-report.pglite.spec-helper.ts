import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * FR-020: the report's real SQL runs on an in-memory PostgreSQL engine. Jest
 * cannot load PGlite's WASM module, so an owned child holds the database: no
 * sockets, no persistent files and no application environment. The source
 * tables carry only the columns the report reads; report_projection_versions
 * is created by its own migration statement and filled by the real
 * mean-scores version migration when one exists.
 */
const WORKER = `
import { PGlite } from '@electric-sql/pglite';
const db = new PGlite();
let queue = Promise.resolve();
process.on('message', (message) => {
  queue = queue.then(async () => {
    if (message.close) {
      await db.close();
      process.disconnect();
      return;
    }
    try {
      const rows = message.script
        ? (await db.exec(message.text), [])
        : (await db.query(message.text, message.values)).rows;
      process.send({ id: message.id, rows });
    } catch (error) {
      process.send({ id: message.id, error: String(error.message) });
    }
  });
});
`;

const SOURCE_TABLES = `
  CREATE TABLE public.grade_versions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL,
    organization_id uuid NOT NULL, assessment_id uuid NOT NULL,
    learner_id uuid NOT NULL, state text NOT NULL,
    value numeric(12,4), max_value numeric(12,4) NOT NULL);
  CREATE TABLE public.grade_current_projections (
    tenant_id uuid NOT NULL, organization_id uuid NOT NULL,
    assessment_id uuid NOT NULL, learner_id uuid NOT NULL, state text NOT NULL,
    current_version_id uuid NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT '2026-12-01T00:00:00Z');
  CREATE TABLE public.assessment_definitions (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid NOT NULL,
    subject_id uuid NOT NULL, component_key text NOT NULL);
  CREATE TABLE public.assessments (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid,
    subject_id uuid, name varchar(255) NOT NULL, deleted_at timestamptz);
  CREATE TABLE public.subjects (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL, name varchar(255) NOT NULL,
    department_id uuid);
  CREATE TABLE public.departments (
    id uuid PRIMARY KEY, tenant_id uuid NOT NULL, organization_id uuid,
    name text NOT NULL);
`;

// INV-VERIFY-097: the canonical run mounts only backend/, so these are read from
// the vendored copies, which scripts/vendor-backend-jest-inputs.mjs keeps byte-equal.
const MIGRATIONS = resolve(
  __dirname,
  '../../test/fixtures/canonical-mount/supabase/migrations',
);

function versionMigrations(): string {
  const table = readFileSync(
    resolve(MIGRATIONS, '20261110124417_37_tenant_isolation.sql'),
    'utf8',
  ).match(
    /CREATE TABLE IF NOT EXISTS public\.report_projection_versions \([\s\S]*?\n\);/,
  );
  if (!table) throw new Error('report_projection_versions DDL not found');
  const inserts = readdirSync(MIGRATIONS)
    .filter((name) =>
      name.endsWith('_report_projection_assessment_mean_scores_version.sql'),
    )
    .map((name) => readFileSync(resolve(MIGRATIONS, name), 'utf8'));
  return [table[0], ...inserts].join('\n');
}

export function meanScorePostgres() {
  const child = spawn(process.execPath, ['--input-type=module', '-e', WORKER], {
    cwd: resolve(__dirname, '../..'),
    env: {},
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
  });
  let sequence = 0;
  const pending = new Map<
    number,
    { resolve: (rows: unknown[]) => void; reject: (error: Error) => void }
  >();
  child.on('exit', (code) => {
    for (const request of pending.values())
      request.reject(new Error(`PostgreSQL child exited ${code}`));
    pending.clear();
  });
  child.on(
    'message',
    (message: { id: number; rows?: unknown[]; error?: string }) => {
      const request = pending.get(message.id);
      if (!request) return;
      pending.delete(message.id);
      if (message.error) request.reject(new Error(message.error));
      else request.resolve(message.rows ?? []);
    },
  );
  function send(body: {
    text: string;
    values?: readonly unknown[];
    script?: boolean;
  }) {
    return new Promise<unknown[]>((resolveRows, reject) => {
      const id = ++sequence;
      pending.set(id, { resolve: resolveRows, reject });
      child.send({ id, ...body });
    });
  }
  return {
    ready: () =>
      send({
        text: `${SOURCE_TABLES}\n${versionMigrations()}`,
        script: true,
      }),
    query: (text: string, values: readonly unknown[] = []) =>
      send({ text, values }),
    async close() {
      const exited = once(child, 'exit');
      child.send({ close: true });
      await exited;
    },
  };
}

export type MeanScorePostgres = ReturnType<typeof meanScorePostgres>;
