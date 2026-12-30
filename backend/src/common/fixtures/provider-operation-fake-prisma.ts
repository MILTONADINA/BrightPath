/**
 * Feature 75 test-only in-memory store for the provider-operation tables.
 * Supports exactly the Prisma calls the feature-75 helpers make, enforces the
 * (tenant_id, intent_id) and (provider, provider_token_digest) uniqueness the
 * migration declares, and records every row so canary tests can scan them.
 * `$transaction` snapshots and restores on throw to mimic a rollback.
 */
import { Prisma } from '@prisma/client';

type Row = Record<string, unknown>;

let counter = 0;
const nextId = (): string => {
  counter += 1;
  const hex = counter.toString(16).padStart(12, 'a');
  return `f75f75f7-5f75-4f75-8f75-${hex.slice(-12)}`;
};

function matches(row: Row, where: Row | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, cond]) => {
    if (cond === undefined) return true;
    // Prisma `{ col: null }` matches SQL NULL; an unset fake column is NULL.
    if (cond === null) return row[key] == null;
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      const c = cond as Row;
      if ('in' in c) return (c.in as unknown[]).includes(row[key]);
      // composite unique selector such as tenant_id_intent_id
      return Object.entries(c).every(([k, v]) => row[k] === v);
    }
    return row[key] === cond;
  });
}

class Table {
  rows: Row[] = [];
  constructor(private readonly unique: string[][] = []) {}

  private conflict(data: Row): boolean {
    return this.unique.some((cols) =>
      this.rows.some((r) =>
        cols.every((c) => r[c] === data[c] && data[c] != null),
      ),
    );
  }

  create = ({ data }: { data: Row }): Promise<Row> => {
    if (this.conflict(data)) {
      return Promise.reject(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
          code: 'P2002',
          clientVersion: 'fake',
        }),
      );
    }
    const now = new Date();
    const row: Row = {
      id: nextId(),
      version: 0,
      created_at: now,
      updated_at: now,
      revoked_at: null,
      approved_by: null,
      provider_ref: null,
      ...data,
    };
    this.rows.push(row);
    return Promise.resolve({ ...row });
  };

  findUnique = ({ where }: { where: Row }): Promise<Row | null> => {
    const row = this.rows.find((r) => matches(r, where));
    return Promise.resolve(row ? { ...row } : null);
  };

  findFirst = ({ where }: { where?: Row }): Promise<Row | null> => {
    const row = this.rows.find((r) => matches(r, where));
    return Promise.resolve(row ? { ...row } : null);
  };

  findMany = ({ where, take }: { where?: Row; take?: number } = {}): Promise<
    Row[]
  > =>
    Promise.resolve(
      this.rows
        .filter((r) => matches(r, where))
        .slice(0, take ?? 1000)
        .map((r) => ({ ...r })),
    );

  updateMany = ({
    where,
    data,
  }: {
    where: Row;
    data: Row;
  }): Promise<{ count: number }> => {
    const hit = this.rows.filter((r) => matches(r, where));
    for (const r of hit) {
      for (const [k, v] of Object.entries(data)) {
        if (v && typeof v === 'object' && 'increment' in (v as Row)) {
          r[k] = (r[k] as number) + ((v as Row).increment as number);
        } else {
          r[k] = v;
        }
      }
    }
    return Promise.resolve({ count: hit.length });
  };
}

export function createProviderOperationFakePrisma() {
  const tables = {
    provider_operation_decisions: new Table(),
    operation_intents: new Table([['tenant_id', 'intent_id']]),
    operation_effects: new Table([['tenant_id', 'intent_ref']]),
    operation_effect_transitions: new Table([
      ['tenant_id', 'effect_ref', 'sequence'],
    ]),
    payment_methods_tokens: new Table([
      ['provider', 'provider_token_digest'],
      ['tenant_id', 'intent_ref'],
    ]),
    mandates: new Table([['tenant_id', 'intent_ref']]),
    payouts: new Table([['tenant_id', 'intent_ref']]),
    audit_logs: new Table(),
    /** FR-014: seeded fee invoices a PROMPT or mandate reserves against. */
    invoices: new Table([['tenant_id', 'invoice_number']]),
    /** FR-014: one entitlement hold per intent (`provider_operation_reservations_intent_key`). */
    provider_operation_reservations: new Table([['tenant_id', 'intent_ref']]),
  };
  /** Every raw statement (advisory locks), in order, as its SQL text. */
  const rawStatements: string[] = [];
  const raw = (query: unknown): Promise<number> => {
    const sql = query as { strings?: readonly string[]; sql?: string };
    rawStatements.push(sql.sql ?? (sql.strings ?? []).join('?'));
    return Promise.resolve(1);
  };
  const snapshot = () =>
    Object.fromEntries(
      Object.entries(tables).map(([k, t]) => [
        k,
        t.rows.map((r) => ({ ...r })),
      ]),
    );
  // B65-C3: reservations read the shared obligation headroom; seeded invoices
  // carry no aid, credit, waiver or ledger allocation.
  const emptySum = {
    aggregate: () => Promise.resolve({ _sum: { amount: null } }),
  };
  const fake = {
    ...tables,
    ledger_allocations: emptySum,
    ledger_adjustments: emptySum,
    finance_waivers: emptySum,
    aid_credits: { groupBy: () => Promise.resolve([]) },
    $executeRaw: raw,
    rawStatements,
    $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      const before = snapshot();
      try {
        return await fn(fake);
      } catch (error) {
        for (const [k, rows] of Object.entries(before)) {
          tables[k as keyof typeof tables].rows = rows;
        }
        throw error;
      }
    },
    /** Every stored row of every table, for canary scans. */
    allRows: (): Row[] => Object.values(tables).flatMap((t) => t.rows),
  };
  return fake;
}

export type ProviderOperationFakePrisma = ReturnType<
  typeof createProviderOperationFakePrisma
>;
