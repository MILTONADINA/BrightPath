/**
 * In-memory Prisma double for the feature 20 ticket row tests. Supports the
 * predicate shapes the ticket helpers emit (equality, `in`, `gte`, AND, OR)
 * and records every audit row and every where-clause so tests can assert
 * that tenant AND leaf predicates are present on each query.
 */
import { randomUUID } from 'node:crypto';
import type {
  IctGrantRow,
  IctGrantSource,
} from '../../common/capabilities/ict-support.capabilities';
import type { IctActorContext } from './ict-ticket-access.helper';

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

export const TENANT_A = '00000000-0000-4000-8000-0000000000a1';
export const TENANT_B = '00000000-0000-4000-8000-0000000000b1';
export const LEAF_S1 = '00000000-0000-4000-8000-000000000051';
export const LEAF_S2 = '00000000-0000-4000-8000-000000000052';
export const REQUESTER = '00000000-0000-4000-8000-0000000000e1';
export const TECHNICIAN = '00000000-0000-4000-8000-0000000000f1';
export const OTHER_STAFF = '00000000-0000-4000-8000-0000000000e2';

function matches(row: Row, where: Where | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'AND') return (cond as Where[]).every((w) => matches(row, w));
    if (key === 'OR') return (cond as Where[]).some((w) => matches(row, w));
    const value = row[key];
    if (cond !== null && typeof cond === 'object' && !(cond instanceof Date)) {
      const c = cond as Record<string, unknown>;
      if ('in' in c) return (c.in as unknown[]).includes(value);
      if ('gte' in c) return value instanceof Date && value >= (c.gte as Date);
      return false;
    }
    return value === cond;
  });
}

function pick(row: Row, select?: Record<string, boolean>): Row {
  if (!select) return { ...row };
  return Object.fromEntries(
    Object.keys(select).map((k) => [k, row[k] ?? null]),
  );
}

export class FakeIctPrisma {
  tickets: Row[] = [];
  intents: Row[] = [];
  audits: Row[] = [];
  staffRows: Row[] = [];
  wheres: Where[] = [];
  $queryRaw: (...args: unknown[]) => Promise<unknown> = () =>
    Promise.resolve([{ count: 0n }]);
  private clock = Date.UTC(2026, 10, 1);

  staff = {
    findFirst: ({ where }: { where: Where }) =>
      Promise.resolve(this.staffRows.find((r) => matches(r, where)) ?? null),
  };

  /** No role grants here: the requester school comes from the staff record. */
  access_grants = {
    findMany: (): Promise<Row[]> => Promise.resolve([]),
  };

  ict_support_tickets = {
    findFirst: ({
      where,
      select,
    }: {
      where: Where;
      select?: Record<string, boolean>;
    }) => {
      this.wheres.push(where);
      const row = this.tickets.find((r) => matches(r, where));
      return Promise.resolve(row ? pick(row, select) : null);
    },
    findMany: (args: {
      where: Where;
      take: number;
      select?: Record<string, boolean>;
      cursor?: { id: string };
      skip?: number;
    }) => {
      this.wheres.push(args.where);
      const sorted = this.tickets
        .filter((r) => matches(r, args.where))
        .sort(
          (a, b) =>
            (b.created_at as Date).getTime() -
              (a.created_at as Date).getTime() ||
            String(b.id).localeCompare(String(a.id)),
        );
      let start = 0;
      if (args.cursor)
        start =
          sorted.findIndex((r) => r.id === args.cursor?.id) + (args.skip ?? 0);
      return Promise.resolve(
        sorted.slice(start, start + args.take).map((r) => pick(r, args.select)),
      );
    },
    count: ({ where }: { where: Where }) => {
      this.wheres.push(where);
      return Promise.resolve(
        this.tickets.filter((r) => matches(r, where)).length,
      );
    },
    create: ({
      data,
      select,
    }: {
      data: Row;
      select?: Record<string, boolean>;
    }) => {
      if (
        this.tickets.some(
          (t) =>
            t.tenant_id === data.tenant_id && t.intent_id === data.intent_id,
        )
      ) {
        return Promise.reject(
          Object.assign(new Error('unique'), { code: 'P2002' }),
        );
      }
      const now = new Date((this.clock += 1000));
      const row: Row = {
        id: randomUUID(),
        assigned_to: null,
        resolution_note: null,
        resolution_evidence_class: null,
        resolution_evidence_ref: null,
        resolved_at: null,
        created_at: now,
        updated_at: now,
        ...data,
      };
      this.tickets.push(row);
      return Promise.resolve(pick(row, select));
    },
    updateMany: ({ where, data }: { where: Where; data: Row }) => {
      this.wheres.push(where);
      const rows = this.tickets.filter((r) => matches(r, where));
      for (const row of rows) {
        for (const [k, v] of Object.entries(data)) {
          if (v && typeof v === 'object' && 'increment' in (v as Row)) {
            row[k] =
              (row[k] as number) + (v as { increment: number }).increment;
          } else row[k] = v;
        }
      }
      return Promise.resolve({ count: rows.length });
    },
  };

  ict_support_ticket_intents = {
    findFirst: ({ where }: { where: Where }) =>
      Promise.resolve(this.intents.find((r) => matches(r, where)) ?? null),
    create: ({ data }: { data: Row }) => {
      if (
        this.intents.some(
          (i) =>
            i.tenant_id === data.tenant_id && i.intent_id === data.intent_id,
        )
      ) {
        return Promise.reject(
          Object.assign(new Error('unique'), { code: 'P2002' }),
        );
      }
      this.intents.push({ ...data });
      return Promise.resolve(data);
    },
  };

  audit_logs = {
    create: ({ data }: { data: Row }) => {
      this.audits.push({ ...data });
      return Promise.resolve(data);
    },
  };

  private queue: Promise<unknown> = Promise.resolve();

  /**
   * Serializable snapshot/rollback transaction: transactions run one at a
   * time (like SERIALIZABLE retry-free ordering) and a throw restores every
   * collection.
   */
  $transaction = <T>(fn: (tx: this) => Promise<T>): Promise<T> => {
    const run = this.queue.then(() => this.runTransaction(fn));
    this.queue = run.catch(() => undefined);
    return run;
  };

  private async runTransaction<T>(fn: (tx: this) => Promise<T>): Promise<T> {
    const snapshot = {
      tickets: this.tickets.map((r) => ({ ...r })),
      intents: this.intents.map((r) => ({ ...r })),
      audits: this.audits.map((r) => ({ ...r })),
    };
    try {
      return await fn(this);
    } catch (error) {
      this.tickets = snapshot.tickets;
      this.intents = snapshot.intents;
      this.audits = snapshot.audits;
      throw error;
    }
  }

  addStaff(userId: string, tenantId: string, organizationId: string) {
    this.staffRows.push({
      user_id: userId,
      tenant_id: tenantId,
      organization_id: organizationId,
      deleted_at: null,
    });
  }
}

export function grantRows(
  capabilities: string[],
  organizationId: string | null,
  tenantWide = false,
): IctGrantRow[] {
  return capabilities.map((capability) => ({
    capability,
    organization_id: organizationId,
    tenant_wide: tenantWide,
  }));
}

export function staticGrantSource(
  byActor: Record<string, IctGrantRow[]>,
): IctGrantSource {
  return {
    listGrants: (_tenant, actor) => Promise.resolve(byActor[actor] ?? []),
  };
}

export function ctxFor(
  actorId: string,
  leafId: string | null,
  grants: IctGrantRow[] = [],
  tenantId = TENANT_A,
): IctActorContext {
  return { tenantId, actorId, leafId, grants };
}

export const uuid = () => randomUUID();
