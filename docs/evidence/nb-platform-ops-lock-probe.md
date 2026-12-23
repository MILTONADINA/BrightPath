# Evidence hold purge lock: two-session probe (F08)

A one-off probe, not part of any gate: the gates have no PostgreSQL server.

**What it ran on.** A scratch PostgreSQL 16 cluster with a hand-made three-table
schema (below), not the migrated schema. The hold publication is simulated by the
same row lock and insert in SQL; `applyEvidenceHold` was not run. The purge side
is the real `legacyBytesHeld`. It does not cover retraction.

**Result with the helper as committed:** `Tests: 2 passed, 2 total`.

**Result with both `FOR UPDATE` clauses removed:** `Tests: 2 failed, 2 total`,
for each table `beforeCommit: false` (expected `undefined`) and `after: false`
(expected `true`): the purge answered "not held" while the hold was being written.

## Schema

```sql
CREATE TABLE public.file_records (id uuid PRIMARY KEY, tenant_id uuid, organization_id uuid, path text, promoted_path text);
CREATE TABLE public.file_objects (id uuid PRIMARY KEY, tenant_id uuid, organization_id uuid, server_path text, legal_hold boolean NOT NULL DEFAULT false);
CREATE TABLE public.evidence_holds (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid NOT NULL, organization_id uuid, target_type text NOT NULL, target_id uuid NOT NULL, purpose text NOT NULL, legal_hold boolean NOT NULL DEFAULT false, expires_at timestamptz, created_at timestamptz NOT NULL DEFAULT now());
```

## Probe

Saved as `backend/src/files/usage/zz-lock-probe.spec.ts`, run with
`pnpm --filter backend exec jest src/files/usage/zz-lock-probe.spec.ts --maxWorkers=1`
against a server on `127.0.0.1:55432`, then removed.

```ts
/** TEMPORARY probe, never committed: GR-11 across two PostgreSQL sessions. */
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'crypto';
import { legacyBytesHeld } from './files-legacy-hold.helper';

const client = () =>
  new PrismaClient({
    adapter: new PrismaPg(
      {
        connectionString: 'postgresql://postgres@127.0.0.1:55432/postgres',
        max: 1,
      },
      { schema: 'public' },
    ),
  });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe.each(['file_records', 'file_objects'])('two sessions on %s', (table) => {
  it('the purge check waits for a hold being written, then sees it', async () => {
    const [holder, purge] = [client(), client()];
    const tenant = randomUUID();
    const school = randomUUID();
    const id = randomUUID();
    const path = `${tenant}/document/${id}.pdf`;
    const column = table === 'file_records' ? 'path' : 'server_path';
    await holder.$executeRawUnsafe(
      `INSERT INTO public.${table} (id, tenant_id, organization_id, ${column}) VALUES ('${id}', '${tenant}', '${school}', '${path}')`,
    );
    const type = table === 'file_records' ? 'file_record' : 'file_object';
    let locked!: () => void;
    const isLocked = new Promise<void>((r) => (locked = r));
    let commit!: () => void;
    const mayCommit = new Promise<void>((r) => (commit = r));
    const publication = holder.$transaction(
      async (tx) => {
        await tx.$queryRawUnsafe(
          `SELECT id FROM public.${table} WHERE id = '${id}' FOR UPDATE`,
        );
        await tx.$executeRawUnsafe(
          `INSERT INTO public.evidence_holds (tenant_id, organization_id, target_type, target_id, purpose) VALUES ('${tenant}', '${school}', '${type}', '${id}', 'probe')`,
        );
        locked();
        await mayCommit;
      },
      { timeout: 20_000 },
    );
    await isLocked;
    let answered: boolean | undefined;
    const check = purge
      .$transaction((tx) => legacyBytesHeld(tx, tenant, [path]), {
        timeout: 20_000,
      })
      .then((v) => (answered = v));
    await wait(1_500);
    const beforeCommit = answered;
    commit();
    await publication;
    await check;
    await Promise.all([holder.$disconnect(), purge.$disconnect()]);
    expect({ beforeCommit, after: answered }).toEqual({
      beforeCommit: undefined,
      after: true,
    });
  }, 40_000);
});
```
