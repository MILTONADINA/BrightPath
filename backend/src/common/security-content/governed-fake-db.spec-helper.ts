/**
 * In-memory Prisma stand-in for the governed-lifecycle unit specs. It enforces
 * the migrations' unique keys (P2002), rolls a failed transaction back and
 * records every call so a spec can assert the predicates of each query. The
 * real constraints and triggers are proven by the repo-contract test.
 */
import { PrismaService } from '../../prisma/prisma.service';
import { matches } from '../../security-ops/security-ops-fake-db.spec-helper';

type Row = Record<string, unknown>;
type Args = {
  where?: Row;
  orderBy?: Record<string, 'asc' | 'desc'> | Record<string, 'asc' | 'desc'>[];
  take?: number;
  data?: Row;
};

const UNIQUE: Record<string, string[][]> = {
  security_entry_procedures: [['tenant_id', 'organization_id', 'version']],
  security_entry_procedure_drafts: [['tenant_id', 'intent_id']],
  security_entry_procedure_publications: [
    ['tenant_id', 'intent_id'],
    ['draft_id'],
  ],
  security_retention_policies: [
    [
      'tenant_id',
      'organization_id',
      'record_kind',
      'retention_class',
      'version',
    ],
  ],
  security_retention_policy_drafts: [['tenant_id', 'intent_id']],
  security_retention_policy_publications: [
    ['tenant_id', 'intent_id'],
    ['draft_id'],
    ['tenant_id', 'organization_id', 'record_kind', 'version'],
  ],
  security_profile_versions: [['profile_id', 'version']],
  security_profile_version_drafts: [['intent_id']],
  security_profile_version_publications: [['intent_id'], ['draft_id']],
  redirect_allowlist_version_drafts: [['intent_id']],
  redirect_allowlist_version_publications: [
    ['intent_id'],
    ['draft_id'],
    ['surface', 'version'],
  ],
};

const comparable = (v: unknown) =>
  v instanceof Date ? v.getTime() : (v as number | string);

function sorted(rows: Row[], orderBy: Args['orderBy']): Row[] {
  const specs = Array.isArray(orderBy) ? orderBy : orderBy ? [orderBy] : [];
  return [...rows].sort((a, b) => {
    for (const spec of specs) {
      const [field, direction] = Object.entries(spec)[0];
      const left = comparable(a[field]);
      const right = comparable(b[field]);
      if (left === right) continue;
      const order = left < right ? -1 : 1;
      return direction === 'desc' ? -order : order;
    }
    return 0;
  });
}

export interface GovernedCall {
  table: string;
  op: string;
  args: Args;
}

export class GovernedFakeDb {
  readonly tables: Record<string, Row[]> = {};
  readonly calls: GovernedCall[] = [];
  private sequence = 0;

  /** The object handed to a service as its PrismaService. */
  readonly client: PrismaService;

  constructor() {
    const transaction = async <T>(work: (tx: unknown) => Promise<T>) => {
      const before = Object.entries(this.tables).map(
        ([name, rows]): [string, Row[]] => [name, [...rows]],
      );
      try {
        return await work(this.client);
      } catch (error) {
        for (const name of Object.keys(this.tables)) this.tables[name] = [];
        for (const [name, rows] of before) this.tables[name] = rows;
        throw error;
      }
    };
    // What a spec replaces (a spy) lives here, never on the service; a
    // restore removes it again.
    const replaced = new Map<PropertyKey, unknown>();
    const own = (property: PropertyKey): unknown =>
      property === '$transaction'
        ? transaction
        : Reflect.get(Object.prototype, property);
    // A constructed service gives the fake its type; no property of it is
    // reached, so nothing connects.
    this.client = new Proxy(new PrismaService(), {
      get: (_service, property) => {
        if (replaced.has(property)) return replaced.get(property);
        if (property === '$transaction' || property in Object.prototype) {
          return own(property);
        }
        return property === 'then'
          ? undefined
          : this.delegate(String(property));
      },
      set: (_service, property, value: unknown) => {
        replaced.set(property, value);
        return true;
      },
      deleteProperty: (_service, property) => {
        replaced.delete(property);
        return true;
      },
    });
  }

  rows(table: string): Row[] {
    this.tables[table] ??= [];
    return this.tables[table];
  }

  seed(table: string, row: Row): Row {
    const full = { id: this.nextId(), created_at: new Date(0), ...row };
    this.rows(table).push(full);
    return full;
  }

  private nextId(): string {
    this.sequence += 1;
    return `00000000-0000-4000-8000-${String(this.sequence).padStart(12, '0')}`;
  }

  private delegate(table: string) {
    const find = (args: Args) =>
      sorted(
        this.rows(table).filter((row) => matches(row, args.where)),
        args.orderBy,
      );
    const log = (op: string, args: Args) =>
      this.calls.push({ table, op, args });
    return {
      findFirst: (args: Args = {}) => {
        log('findFirst', args);
        const [row] = find(args);
        return Promise.resolve(row ? { ...row } : null);
      },
      findUnique: (args: Args = {}) => {
        log('findUnique', args);
        // A compound unique selector nests its columns under one key.
        const where = Object.values(args.where ?? {}).reduce<Row>(
          (flat, value) => ({ ...flat, ...(value as Row) }),
          {},
        );
        const row = this.rows(table).find((r) => matches(r, where));
        return Promise.resolve(row ? { ...row } : null);
      },
      findMany: (args: Args = {}) => {
        log('findMany', args);
        return Promise.resolve(
          find(args)
            .slice(0, args.take)
            .map((row) => ({ ...row })),
        );
      },
      create: (args: Args) => {
        log('create', args);
        const row: Row = { id: this.nextId(), ...args.data };
        const clash = (UNIQUE[table] ?? []).some((key) =>
          this.rows(table).some((other) =>
            key.every((column) => other[column] === row[column]),
          ),
        );
        if (clash) {
          return Promise.reject(
            Object.assign(new Error('Unique constraint failed'), {
              code: 'P2002',
            }),
          );
        }
        this.rows(table).push(row);
        return Promise.resolve({ ...row });
      },
    };
  }
}

/** The stable code and status of a refused promise. */
export async function refusalOf(
  work: Promise<unknown>,
): Promise<{ code: string; status: number; details: unknown }> {
  try {
    await work;
  } catch (error) {
    const refusal = error as {
      getStatus(): number;
      getResponse(): { code: string; details: unknown };
    };
    const body = refusal.getResponse();
    return {
      code: body.code,
      status: refusal.getStatus(),
      details: body.details,
    };
  }
  throw new Error('expected a refusal');
}
