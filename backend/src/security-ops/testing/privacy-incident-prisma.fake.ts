import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';

/**
 * In-memory stand-in for the four privacy_incident* tables, used by the
 * feature 81 specs. It honours exactly the predicates the register helper
 * issues (id, intent_id, grantee, expiry, revocation, version) so a missing
 * predicate in the helper shows up as a wrong answer here. Test-only
 * (excluded from the build by tsconfig.build.json `src/**\/testing/**`).
 */
type Row = Record<string, any>;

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
          (v instanceof Date ? v.getTime() > cond.gt.getTime() : v > cond.gt)
        );
      if ('in' in cond) return cond.in.includes(v);
      if ('has' in cond) return Array.isArray(v) && v.includes(cond.has);
    }
    return v === cond;
  });

function table(rows: Row[], defaults: () => Row) {
  return {
    rows,
    findMany(args: Row = {}) {
      let out = rows.filter((r) => matches(r, args.where));
      if (args.orderBy) {
        const [[k, dir]] = Object.entries<string>(args.orderBy);
        out = [...out].sort(
          (a, b) =>
            (a[k] < b[k] ? -1 : a[k] > b[k] ? 1 : 0) *
            (dir === 'desc' ? -1 : 1),
        );
      }
      if (args.distinct) {
        const seen = new Set<string>();
        out = out.filter((r) => {
          const key = args.distinct.map((d: string) => r[d]).join('|');
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
      }
      if (args.take !== undefined) out = out.slice(0, args.take);
      return Promise.resolve(out.map((r) => ({ ...r })));
    },
    async findFirst(args: Row = {}) {
      return (await this.findMany({ ...args, take: 1 }))[0] ?? null;
    },
    findUnique(args: Row) {
      return Promise.resolve(
        rows.find((r) => matches(r, args.where))
          ? { ...rows.find((r) => matches(r, args.where))! }
          : null,
      );
    },
    async findUniqueOrThrow(args: Row) {
      const r = await this.findUnique(args);
      if (!r) throw new Error('not found');
      return r;
    },
    count(args: Row = {}) {
      return Promise.resolve(rows.filter((r) => matches(r, args.where)).length);
    },
    create(args: Row) {
      const row = {
        id: randomUUID(),
        created_at: new Date(),
        ...defaults(),
        ...args.data,
      };
      rows.push(row);
      return Promise.resolve({ ...row });
    },
    updateMany(args: Row) {
      const hit = rows.filter((r) => matches(r, args.where));
      for (const r of hit) {
        for (const [k, v] of Object.entries(args.data as Row)) {
          if (v !== null && typeof v === 'object' && 'increment' in (v as Row))
            r[k] += (v as Row).increment;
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
