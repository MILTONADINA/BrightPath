/**
 * Test-only PostgreSQL stand-in for the feature 56 specs: committed rows, a
 * per-key insert lock (a racing insert waits for the holder, as a unique index
 * does), all-or-nothing commit, and a business table with the
 * unique(tenant_id, intent_id) backstop.
 */
import { Prisma } from '@prisma/client';

type Row = Record<string, unknown> & { key: string; tenant_id: string };

export function uniqueViolation(
  target?: string[],
): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('unique', {
    code: 'P2002',
    clientVersion: 'test',
    ...(target ? { meta: { target } } : {}),
  });
}

export class FakeReplayDb {
  readonly rows = new Map<string, Row>();
  readonly businessIntents = new Set<string>();
  auditFacts = 0;
  private readonly inflight = new Map<string, Promise<void>>();
  /** Simulates process death after commit and before the response. */
  killAfterCommit = false;

  readonly idempotency_keys = {
    findFirst: (args: { where: { key: string; tenant_id: string } }) => {
      const r = this.rows.get(args.where.key);
      return Promise.resolve(
        r && r.tenant_id === args.where.tenant_id ? r : null,
      );
    },
  };

  async $transaction<T>(fn: (tx: never) => Promise<T>): Promise<T> {
    const staged = new Map<string, Row>();
    const stagedIntents: string[] = [];
    let stagedAudit = 0;
    const held: Array<() => void> = [];
    const tx = {
      idempotency_keys: {
        create: async ({ data }: { data: Row }) => {
          const prior = this.inflight.get(data.key);
          if (prior) await prior;
          if (this.rows.has(data.key)) throw uniqueViolation();
          let release!: () => void;
          this.inflight.set(data.key, new Promise<void>((r) => (release = r)));
          held.push(() => {
            this.inflight.delete(data.key);
            release();
          });
          staged.set(data.key, { ...data, response: null, status_code: null });
        },
        update: ({
          where,
          data,
        }: {
          where: { key: string; tenant_id: string };
          data: Row;
        }) => {
          const found = staged.get(where.key) ?? this.rows.get(where.key);
          // Like Prisma's extended unique where: a row of another tenant (or a
          // where without the tenant predicate) matches nothing (INV-TENANCY-001).
          const base =
            found && found.tenant_id === where.tenant_id ? found : undefined;
          if (!base)
            return Promise.reject(
              new Error(`missing idempotency row ${where.key}`),
            );
          staged.set(where.key, { ...base, ...data });

          return Promise.resolve();
        },
      },
      business: {
        insert: (tenantId: string, intentId: string) => {
          const id = `${tenantId}:${intentId}`;
          if (this.businessIntents.has(id) || stagedIntents.includes(id)) {
            return Promise.reject(uniqueViolation(['tenant_id', 'intent_id']));
          }
          stagedIntents.push(id);
          stagedAudit += 1;
          return Promise.resolve({ id });
        },
      },
    };
    try {
      const out = await fn(tx as never);
      staged.forEach((v, k) => this.rows.set(k, v));
      stagedIntents.forEach((i) => this.businessIntents.add(i));
      this.auditFacts += stagedAudit;
      if (this.killAfterCommit) {
        this.killAfterCommit = false;
        throw new Error('process killed after commit');
      }
      return out;
    } finally {
      held.forEach((r) => r());
    }
  }
}

/** The business effect a test operation commits through the intent primitive. */
export function businessEffect(tenantId: string, intentId: string) {
  return async (tx: unknown) =>
    (
      tx as {
        business: { insert: (t: string, i: string) => Promise<{ id: string }> };
      }
    ).business.insert(tenantId, intentId);
}
