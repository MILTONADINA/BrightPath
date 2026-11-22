import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import type { Prisma } from '@prisma/client';

interface QueueFixtureRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  assessment_id: string;
  learner_id: string;
  version: number;
  state: string;
}

/** Execute the actual selection SQL in PostgreSQL (PGlite), not a SQL mock.
 * The child runner avoids Jest's WASM module-loader limitations. Only selected
 * ids cross this boundary; the service hydrates full Prisma rows separately. */
export function selectQueueIds(rows: QueueFixtureRow[], query: Prisma.Sql) {
  const steps = [
    {
      sql: `CREATE TABLE public.grade_versions (
        id text PRIMARY KEY, tenant_id uuid NOT NULL,
        organization_id uuid NOT NULL, assessment_id uuid NOT NULL,
        learner_id uuid NOT NULL, version integer NOT NULL, state text NOT NULL
      )`,
    },
    ...rows.map((row) => ({
      sql: `INSERT INTO public.grade_versions VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      values: [
        row.id,
        row.tenant_id,
        row.organization_id,
        row.assessment_id,
        row.learner_id,
        row.version,
        row.state,
      ],
    })),
    { sql: query.text, values: query.values },
  ];
  const results = JSON.parse(
    execFileSync(
      process.execPath,
      [join(__dirname, '../queues/scale-pglite-runner.mjs')],
      { input: JSON.stringify(steps), cwd: join(__dirname, '../..') },
    ).toString(),
  ) as { rows?: { id: string }[]; error?: string }[];
  for (const result of results) {
    if (result.error) throw new Error(result.error);
  }
  return results.at(-1)?.rows ?? [];
}
