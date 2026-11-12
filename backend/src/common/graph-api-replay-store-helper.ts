/**
 * BPB-API-REPLAY D5 store double (test support; performs no real I/O).
 *
 * A PostgreSQL stand-in with real transaction semantics that the D5 acceptance
 * spec drives through the REAL intent primitive (runApiReplayIntent) and the
 * REAL retention reaper (reapApiReplayIdentities):
 *  - one durable database shared by any number of serverless instances;
 *  - each transaction stages its writes and commits them all-or-nothing;
 *  - the idempotency_keys primary key behaves like a unique index: a racing
 *    insert of the same key WAITS for the holder's transaction, then fails with
 *    P2002 if the holder committed (or proceeds if it rolled back);
 *  - the business effect table carries the unique(tenant_id, intent_id)
 *    backstop, and every effect writes one audit fact in the same transaction;
 *  - process death can be injected before commit (rollback, nothing durable)
 *    or after commit and before the response (durable, response lost);
 *  - $executeRaw interprets ONLY the api-replay retention DELETE, evaluating
 *    each of its predicates against the database clock; any other statement or
 *    a statement missing a predicate is rejected, so the double cannot hide a
 *    weakened query.
 */
import { Prisma } from '@prisma/client';

export interface DurableIdentityRow {
  key: string;
  tenant_id: string;
  organization_id: string | null;
  catalogue_operation_id: string | null;
  intent_id: string | null;
  semantic_digest: string | null;
  digest_version: number | null;
  state: string | null;
  response: unknown;
  status_code: number | null;
  created_at: Date;
  expires_at: Date;
  retain_until: Date | null;
}

export interface BusinessEffectRow {
  readonly id: string;
  readonly tenant_id: string;
  readonly organization_id: string | null;
  readonly intent_id: string;
  readonly payload: string;
}

export interface AuditFactRow {
  readonly tenant_id: string;
  readonly intent_id: string;
  readonly event: string;
}

export function replayUniqueViolation(
  target?: string[],
): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('unique', {
    code: 'P2002',
    clientVersion: 'test',
    ...(target ? { meta: { target } } : {}),
  });
}

export class ProcessKilledError extends Error {
  constructor(readonly phase: 'before-commit' | 'after-commit') {
    super(`process killed ${phase}`);
  }
}

/** The transaction client the test effects receive. */
export interface ReplayDoubleTx {
  idempotency_keys: {
    create(args: { data: Partial<DurableIdentityRow> }): Promise<void>;
    update(args: {
      where: { key: string };
      data: Partial<DurableIdentityRow>;
    }): Promise<void>;
  };
  business_effects: {
    create(args: {
      data: Omit<BusinessEffectRow, 'id'>;
    }): Promise<BusinessEffectRow>;
  };
  audit_facts: {
    create(args: { data: AuditFactRow }): Promise<void>;
  };
}

const yieldTurn = () => new Promise<void>((r) => setImmediate(r));

/** The durable database shared by every instance. */
export class ReplayPostgresDouble {
  readonly rows = new Map<string, DurableIdentityRow>();
  readonly effects: BusinessEffectRow[] = [];
  readonly auditFacts: AuditFactRow[] = [];
  /** Commit log, in order, for "completion persisted before response" checks. */
  readonly log: string[] = [];
  private readonly keyLocks = new Map<string, Promise<void>>();
  private nowMs: number;

  constructor(startMs = Date.UTC(2026, 10, 12, 8, 0, 0)) {
    this.nowMs = startMs;
  }

  now(): Date {
    return new Date(this.nowMs);
  }

  advance(ms: number): void {
    this.nowMs += ms;
  }

  instance(name: string): ReplayInstance {
    return new ReplayInstance(this, name);
  }

  /** Runs one transaction for `instance`; see the class comment. */
  async transact<T>(
    instance: ReplayInstance,
    fn: (tx: ReplayDoubleTx) => Promise<T>,
  ): Promise<T> {
    const staged = new Map<string, DurableIdentityRow>();
    const stagedEffects: BusinessEffectRow[] = [];
    const stagedAudit: AuditFactRow[] = [];
    const releases: Array<() => void> = [];
    const tx: ReplayDoubleTx = {
      idempotency_keys: {
        create: async ({ data }) => {
          const key = data.key as string;
          // A unique index makes a racing insert wait for the holder.
          for (;;) {
            const holder = this.keyLocks.get(key);
            if (!holder) break;
            await holder;
          }
          if (this.rows.has(key)) throw replayUniqueViolation(['key']);
          let release!: () => void;
          this.keyLocks.set(key, new Promise<void>((r) => (release = r)));
          releases.push(() => {
            this.keyLocks.delete(key);
            release();
          });
          staged.set(key, {
            key,
            tenant_id: data.tenant_id as string,
            organization_id: data.organization_id ?? null,
            catalogue_operation_id: data.catalogue_operation_id ?? null,
            intent_id: data.intent_id ?? null,
            semantic_digest: data.semantic_digest ?? null,
            digest_version: data.digest_version ?? null,
            state: data.state ?? null,
            response: null,
            status_code: null,
            created_at: this.now(),
            expires_at: data.expires_at as Date,
            retain_until: data.retain_until ?? null,
          });
          await yieldTurn();
        },
        update: async ({ where, data }) => {
          await yieldTurn();
          const row = staged.get(where.key) ?? this.rows.get(where.key);
          if (!row) throw new Error('record to update not found');
          staged.set(where.key, { ...row, ...data });
        },
      },
      business_effects: {
        create: async ({ data }) => {
          const id = `${data.tenant_id}:${data.intent_id}`;
          if (
            this.effects.some((e) => e.id === id) ||
            stagedEffects.some((e) => e.id === id)
          ) {
            throw replayUniqueViolation(['tenant_id', 'intent_id']);
          }
          const row = { ...data, id };
          stagedEffects.push(row);
          await yieldTurn();
          return row;
        },
      },
      audit_facts: {
        create: async ({ data }) => {
          await yieldTurn();
          stagedAudit.push(data);
        },
      },
    };
    try {
      const out = await fn(tx);
      if (instance.consumeKill('before-commit')) {
        throw new ProcessKilledError('before-commit');
      }
      staged.forEach((row, key) => {
        this.rows.set(key, row);
        this.log.push(`commit:${key}:${row.state}`);
      });
      this.effects.push(...stagedEffects);
      this.auditFacts.push(...stagedAudit);
      if (instance.consumeKill('after-commit')) {
        throw new ProcessKilledError('after-commit');
      }
      return out;
    } finally {
      releases.forEach((release) => release());
    }
  }

  /**
   * Interprets the api-replay retention DELETE issued by
   * reapApiReplayIdentities, evaluating each predicate on the database clock.
   */
  executeRetention(sql: Prisma.Sql): number {
    const text = sql.strings.join('?');
    const required = [
      'DELETE FROM public.idempotency_keys',
      'key LIKE ?',
      "state IN ('COMPLETED', 'RECONCILED')",
      'retain_until IS NOT NULL',
      'retain_until < now()',
      'created_at < now() - make_interval(secs => ?)',
      'LIMIT ?',
    ];
    for (const fragment of required) {
      if (!text.includes(fragment)) {
        throw new Error(`unrecognised retention statement: ${fragment}`);
      }
    }
    const [likePattern, windowSecs, limit] = sql.values as [
      string,
      number,
      number,
    ];
    const prefix = likePattern.replace(/%$/, '');
    const now = this.nowMs;
    let deleted = 0;
    for (const [key, row] of this.rows) {
      if (deleted >= limit) break;
      if (this.keyLocks.has(key)) continue; // FOR UPDATE SKIP LOCKED
      const eligible =
        key.startsWith(prefix) &&
        (row.state === 'COMPLETED' || row.state === 'RECONCILED') &&
        row.retain_until !== null &&
        row.retain_until.getTime() < now &&
        row.created_at.getTime() < now - windowSecs * 1000;
      if (eligible) {
        this.rows.delete(key);
        deleted += 1;
      }
    }
    return deleted;
  }
}

/** One serverless instance: an ApiReplayIntentClient over the shared double. */
export class ReplayInstance {
  private kills: Array<'before-commit' | 'after-commit'> = [];

  constructor(
    private readonly db: ReplayPostgresDouble,
    readonly name: string,
  ) {}

  /** The next transaction on this instance dies at `phase`. */
  killNext(phase: 'before-commit' | 'after-commit'): void {
    this.kills.push(phase);
  }

  consumeKill(phase: 'before-commit' | 'after-commit'): boolean {
    if (this.kills[0] !== phase) return false;
    this.kills.shift();
    return true;
  }

  $transaction<T>(fn: (tx: ReplayDoubleTx) => Promise<T>): Promise<T> {
    return this.db.transact(this, fn);
  }

  readonly idempotency_keys = {
    findFirst: async (args: { where: { key: string; tenant_id: string } }) => {
      await yieldTurn();
      const row = this.db.rows.get(args.where.key);
      return row && row.tenant_id === args.where.tenant_id ? { ...row } : null;
    },
  };

  async $executeRaw(sql: Prisma.Sql): Promise<number> {
    await yieldTurn();
    return this.db.executeRetention(sql);
  }
}

/**
 * The business effect a test operation commits through the intent primitive:
 * one effect row (unique per tenant and intent) and one audit fact, in the
 * primitive's transaction.
 */
export function recordedEffect(
  tenantId: string,
  organizationId: string | null,
  intentId: string,
  payload: string,
  before?: () => void,
) {
  return async (
    tx: unknown,
  ): Promise<{ effectId: string; payload: string }> => {
    before?.();
    const db = tx as ReplayDoubleTx;
    const row = await db.business_effects.create({
      data: {
        tenant_id: tenantId,
        organization_id: organizationId,
        intent_id: intentId,
        payload,
      },
    });
    await db.audit_facts.create({
      data: { tenant_id: tenantId, intent_id: intentId, event: 'effect' },
    });
    return { effectId: row.id, payload };
  };
}
