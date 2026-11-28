import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';

/**
 * In-memory Prisma stand-in for the feature 20 service / integration-change
 * behaviour specs (FR-012, FR-013, US-20.4, US-20.5). Test support only: it
 * implements the subset of where/select/update semantics those services use,
 * a unique (tenant_id, intent_id) index, the reviewer-separation CHECK and
 * transaction rollback by snapshot. It also records every model it touched so
 * a spec can prove a service-record write changed no integration state.
 */
type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (cond === undefined) return true;
    const value = row[key];
    if (cond && typeof cond === 'object' && !Array.isArray(cond)) {
      const c = cond as { in?: unknown[]; not?: unknown };
      if (c.in) return c.in.includes(value);
      if ('not' in c) return value !== c.not;
    }
    return value === cond;
  });
}

function pick(row: Row, select?: Record<string, boolean>): Row {
  if (!select) return { ...row };
  return Object.fromEntries(Object.keys(select).map((k) => [k, row[k]]));
}

function applyData(row: Row, data: Row): void {
  for (const [key, value] of Object.entries(data)) {
    if (value && typeof value === 'object' && 'increment' in (value as Row)) {
      row[key] =
        (row[key] as number) + (value as { increment: number }).increment;
    } else if (value !== undefined) {
      row[key] = value;
    }
  }
}

function uniqueViolation(
  target: string[],
): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
    meta: { target },
  });
}

class FakeModel {
  constructor(
    readonly name: string,
    readonly store: { rows: Row[]; touched: Set<string> },
    readonly defaults: () => Row,
    readonly check: (row: Row) => void = () => undefined,
  ) {}
  private get rows(): Row[] {
    return (this.store as unknown as Record<string, Row[]>)[this.name] ?? [];
  }
  private set rows(value: Row[]) {
    (this.store as unknown as Record<string, Row[]>)[this.name] = value;
  }
  findMany = (
    args: {
      where?: Where;
      select?: Record<string, boolean>;
      take?: number;
    } = {},
  ) => {
    const rows = this.rows
      .filter((r) => matches(r, args.where))
      .sort((a, b) => String(b.id).localeCompare(String(a.id)));
    return Promise.resolve(
      rows.slice(0, args.take ?? rows.length).map((r) => pick(r, args.select)),
    );
  };
  count = (args: { where?: Where } = {}) =>
    Promise.resolve(this.rows.filter((r) => matches(r, args.where)).length);
  findFirst = (
    args: { where?: Where; select?: Record<string, boolean> } = {},
  ) => {
    const row = this.rows.find((r) => matches(r, args.where));
    return Promise.resolve(row ? pick(row, args.select) : null);
  };
  findFirstOrThrow = async (
    args: { where?: Where; select?: Record<string, boolean> } = {},
  ) => {
    const row = await this.findFirst(args);
    if (!row) throw new Error(`${this.name} not found`);
    return row;
  };
  // The injected check throws inside each executor, so a refusal rejects.
  create = (args: { data: Row; select?: Record<string, boolean> }) =>
    new Promise<Row>((resolve) => {
      const row: Row = { ...this.defaults(), ...args.data };
      this.check(row);
      if (this.name === 'ict_admin_intents') {
        const dup = this.rows.some(
          (r) => r.tenant_id === row.tenant_id && r.intent_id === row.intent_id,
        );
        if (dup) throw uniqueViolation(['tenant_id', 'intent_id']);
      }
      this.rows = [...this.rows, row];
      this.store.touched.add(this.name);
      resolve(pick(row, args.select));
    });
  updateMany = (args: { where: Where; data: Row }) =>
    new Promise<{ count: number }>((resolve) => {
      let count = 0;
      for (const row of this.rows.filter((r) => matches(r, args.where))) {
        const next = { ...row };
        applyData(next, args.data);
        this.check(next);
        Object.assign(row, next);
        count += 1;
      }
      if (count) this.store.touched.add(this.name);
      resolve({ count });
    });
  update = (args: {
    where: Where;
    data: Row;
    select?: Record<string, boolean>;
  }) => {
    const row = this.rows.find((r) => matches(r, args.where));
    if (!row) return Promise.reject(new Error(`${this.name} not found`));
    applyData(row, args.data);
    this.store.touched.add(this.name);
    return Promise.resolve(pick(row, args.select));
  };
}

export function createIctAdminFakePrisma() {
  const store = { rows: [] as Row[], touched: new Set<string>() } as {
    rows: Row[];
    touched: Set<string>;
  } & Record<string, Row[] | Set<string>>;
  const now = () => new Date();
  const model = (
    name: string,
    defaults: () => Row,
    check?: (row: Row) => void,
  ) => new FakeModel(name, store, defaults, check);
  const prisma = {
    ict_service_records: model('ict_service_records', () => ({
      id: randomUUID(),
      version: 1,
      created_at: now(),
      updated_at: now(),
      approved_reference_kind: null,
      approved_reference: null,
      approved_reference_label: null,
      provider_account_ref: null,
      environment: null,
      updated_by: null,
    })),
    ict_integration_changes: model(
      'ict_integration_changes',
      () => ({
        id: randomUUID(),
        version: 1,
        created_at: now(),
        state: 'proposed',
        reviewed_by: null,
        reviewed_provider_account_ref: null,
        reviewed_environment: null,
        reviewer_evidence_ref: null,
        reviewed_at: null,
        applied_by: null,
        applied_at: null,
        provider_receipt_ref: null,
      }),
      (row) => {
        if (row.reviewed_by && row.reviewed_by === row.proposed_by) {
          throw new Error('ict_integration_changes_reviewer_separation');
        }
      },
    ),
    ict_admin_intents: model('ict_admin_intents', () => ({
      id: randomUUID(),
      created_at: now(),
    })),
    profiles: model('profiles', () => ({ id: randomUUID() })),
    audit_logs: model('audit_logs', () => ({
      id: randomUUID(),
      created_at: now(),
    })),
    async $transaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
      const snapshot = new Map<string, Row[]>();
      for (const key of Object.keys(store)) {
        const value = store[key];
        if (Array.isArray(value))
          snapshot.set(
            key,
            value.map((r) => ({ ...r })),
          );
      }
      try {
        return await fn(prisma);
      } catch (error) {
        // A table first written inside the failed transaction rolls back too.
        for (const key of Object.keys(store)) {
          if (Array.isArray(store[key]) && !snapshot.has(key)) store[key] = [];
        }
        for (const [key, rows] of snapshot) store[key] = rows;
        throw error;
      }
    },
  };
  const rowsOf = (name: string): Row[] =>
    (store[name] as Row[] | undefined) ?? [];
  const seed = (name: string, row: Row) => {
    store[name] = [...rowsOf(name), row];
  };
  return { prisma, store, rowsOf, seed };
}
