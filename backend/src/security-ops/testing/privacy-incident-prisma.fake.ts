import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';

/**
 * In-memory stand-in for the four privacy_incident* tables, used by the
 * feature 81 specs. It honours exactly the predicates the register helper
 * issues (id, intent_id, grantee, expiry, revocation, version) so a missing
 * predicate in the helper shows up as a wrong answer here. Test-only
 * (excluded from the build by tsconfig.build.json `src/**\/testing/**`).
 */
type Row = Record<string, unknown>;

/** The delegate arguments the register helper issues. */
export interface Args {
  where?: Row;
  orderBy?: Record<string, string>;
  distinct?: string[];
  take?: number;
}

/** Range and sort columns are numbers, strings or dates. */
const rangeKey = (value: unknown) => value as number | string | Date;

const matches = (row: Row, where: Row = {}): boolean =>
  Object.entries(where).every(([k, cond]) => {
    const v = row[k];
    if (
      cond !== null &&
      typeof cond === 'object' &&
      !(cond instanceof Date) &&
      !Array.isArray(cond)
    ) {
      if ('gt' in cond)
        return (
          v !== null &&
          v !== undefined &&
          (v instanceof Date
            ? v.getTime() > (cond.gt as Date).getTime()
            : rangeKey(v) > rangeKey(cond.gt))
        );
      if ('in' in cond) return (cond.in as unknown[]).includes(v);
      if ('has' in cond) return Array.isArray(v) && v.includes(cond.has);
    }
    return v === cond;
  });

function table(rows: Row[], defaults: () => Row) {
  return {
    rows,
    findMany(args: Args = {}) {
      let out = rows.filter((r) => matches(r, args.where));
      if (args.orderBy) {
        const [[k, dir]] = Object.entries(args.orderBy);
        out = [...out].sort(
          (a, b) =>
            (rangeKey(a[k]) < rangeKey(b[k])
              ? -1
              : rangeKey(a[k]) > rangeKey(b[k])
                ? 1
                : 0) * (dir === 'desc' ? -1 : 1),
        );
      }
      const distinct = args.distinct;
      if (distinct) {
        const seen = new Set<string>();
        out = out.filter((r) => {
          const key = distinct.map((d) => r[d]).join('|');
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      }
      if (args.take !== undefined) out = out.slice(0, args.take);
      return Promise.resolve(out.map((r) => ({ ...r })));
    },
    async findFirst(args: Args = {}) {
      return (await this.findMany({ ...args, take: 1 }))[0] ?? null;
    },
    findUnique(args: Args) {
      return Promise.resolve(
        rows.find((r) => matches(r, args.where))
          ? { ...rows.find((r) => matches(r, args.where))! }
          : null,
      );
    },
    async findUniqueOrThrow(args: Args) {
      const r = await this.findUnique(args);
      if (!r) throw new Error('not found');
      return r;
    },
    count(args: Args = {}) {
      return Promise.resolve(rows.filter((r) => matches(r, args.where)).length);
    },
    create(args: { data: Row }) {
      const row = {
        id: randomUUID(),
        created_at: new Date(),
        ...defaults(),
        ...args.data,
      };
      rows.push(row);
      return Promise.resolve({ ...row });
    },
    updateMany(args: { where?: Row; data: Row }) {
      const hit = rows.filter((r) => matches(r, args.where));
      for (const r of hit) {
        for (const [k, v] of Object.entries(args.data)) {
          if (v !== null && typeof v === 'object' && 'increment' in v)
            r[k] = (r[k] as number) + (v.increment as number);
          else r[k] = v === Prisma.DbNull ? null : v;
        }
      }
      return Promise.resolve({ count: hit.length });
    },
  };
}

export function createPrivacyIncidentPrismaFake() {
  const incidents: Row[] = [];
  const events: Row[] = [];
  const grants: Row[] = [];
  const fake = {
    privacy_incidents: table(incidents, () => ({
      state: 'REPORTED',
      suspected_or_confirmed: 'SUSPECTED',
      account_verified: false,
      scope_uncertain: true,
      harm: 'UNCERTAIN',
      clock_origin_at: null,
      deadline_basis: 'UNDECIDED',
      item_exceptions: {},
      notification_decision: null,
      version: 1,
      updated_at: new Date(),
    })),
    privacy_incident_events: table(events, () => ({
      from_state: null,
      to_state: null,
      refusal_code: null,
      reason: null,
      evidence_digest: null,
      idempotency_key: null,
      request_digest: null,
    })),
    privacy_incident_access_grants: table(grants, () => ({
      revoked_at: null,
      content_tenant_id: null,
      content_organization_id: null,
    })),
    async $transaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T> {
      return fn(fake);
    },
  };
  return fake;
}

export type PrivacyIncidentPrismaFake = ReturnType<
  typeof createPrivacyIncidentPrismaFake
>;
