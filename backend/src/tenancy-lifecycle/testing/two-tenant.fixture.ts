/**
 * Feature 36 acceptance fixture (FR-001 / BP-BLUEPRINT-0098-001): two tenants,
 * each a group root with two sibling leaf schools, and a separate principal per
 * leaf. The in-memory store honours every predicate it is given, serializes
 * transactions like a Postgres row lock, rolls back on throw, and models the
 * authority_generations monotonic trigger. Each `mutation` flag deliberately
 * breaks one guarantee so a case can prove it fails under that mutation.
 */
import type { PrismaService } from '../../prisma/prisma.service';
import { AuthorityGenerationService } from '../authority-generation.service';

export const TENANT_A = '11111111-1111-4111-8111-111111111111';
export const TENANT_B = '33333333-3333-4333-8333-333333333333';
export const LEAF_A1 = 'a1a1a1a1-0000-4000-8000-00000000a001';
export const LEAF_A2 = 'a2a2a2a2-0000-4000-8000-00000000a002';
export const LEAF_B1 = 'b1b1b1b1-0000-4000-8000-00000000b001';
export const LEAF_B2 = 'b2b2b2b2-0000-4000-8000-00000000b002';
export const PRINCIPAL_A1 = 'aaaa0001-0000-4000-8000-000000000001';
export const PRINCIPAL_A2 = 'aaaa0002-0000-4000-8000-000000000002';
export const PRINCIPAL_B1 = 'bbbb0001-0000-4000-8000-000000000001';
export const PRINCIPAL_B2 = 'bbbb0002-0000-4000-8000-000000000002';
export const ADMIN_A = 'aaaa00ad-0000-4000-8000-0000000000ad';

export const LEAVES: Record<string, string> = {
  [LEAF_A1]: TENANT_A,
  [LEAF_A2]: TENANT_A,
  [LEAF_B1]: TENANT_B,
  [LEAF_B2]: TENANT_B,
};

export const leaf = (tenantId: string, organizationId: string) =>
  ({ kind: 'leaf', tenantId, organizationId }) as const;
export const principal = (userId: string, tenantId: string) => ({
  userId,
  tenantId,
});

export interface TwoTenantMutations {
  /** Bump reads then writes without the ON CONFLICT row lock (lost update). */
  nonAtomicBump?: boolean;
  /** organizations lookups ignore the tenant_id predicate (dropped scope). */
  ignoreTenantPredicate?: boolean;
  /** The monotonic trigger is missing: a restore may lower a generation. */
  allowGenerationDecrease?: boolean;
}

interface GenRow {
  tenant_id: string;
  subject_kind: string;
  subject_id: string;
  generation: bigint;
}

type Row = Record<string, unknown>;

/** The where-filters the generation, organization and quota code sends. */
interface Where extends Row {
  id?: string;
  tenant_id?: string;
  OR?: Row[];
}

/** A Prisma.sql template as $queryRaw receives it. */
interface Sql {
  strings?: readonly string[];
  values: unknown[];
}

/** The fixture models string keys; anything else is an unmodelled call. */
const text = (value: unknown): string => {
  if (typeof value !== 'string') throw new Error('fixture expected a string');
  return value;
};

const key = (t: string, k: string, s: string) => `${t}|${k}|${s}`;
const tick = () => new Promise<void>((resolve) => setImmediate(resolve));

export function makeTwoTenantDb(mutations: TwoTenantMutations = {}) {
  const rows = new Map<string, GenRow>();
  const audits: Row[] = [];
  const tenantStatus: Record<string, { status: string; is_active: boolean }> = {
    [TENANT_A]: { status: 'active', is_active: true },
    [TENANT_B]: { status: 'active', is_active: true },
  };
  let lockTail: Promise<void> = Promise.resolve();

  const bump = async (values: unknown[]) => {
    const [tenantId, kind, subjectId] = values as string[];
    const k = key(tenantId, kind, subjectId);
    if (mutations.nonAtomicBump) {
      const current = rows.get(k)?.generation ?? BigInt(0);
      await tick(); // a concurrent bump reads the same value here
      rows.set(k, {
        tenant_id: tenantId,
        subject_kind: kind,
        subject_id: subjectId,
        generation: current + BigInt(1),
      });
      return [{ generation: current + BigInt(1) }];
    }
    const next = (rows.get(k)?.generation ?? BigInt(0)) + BigInt(1);
    rows.set(k, {
      tenant_id: tenantId,
      subject_kind: kind,
      subject_id: subjectId,
      generation: next,
    });
    return [{ generation: next }];
  };

  const select = (tenantId: string, principalId: string) =>
    [...rows.values()]
      .filter(
        (r) =>
          r.tenant_id === tenantId &&
          ((r.subject_kind === 'tenant' && r.subject_id === tenantId) ||
            (r.subject_kind === 'principal' && r.subject_id === principalId)),
      )
      .map((r) => ({ ...r }));

  const client: Row = {
    authority_generations: {
      // text() throws inside the executor, so an unmodelled call rejects.
      findMany: jest.fn(
        ({ where }: { where: Where }) =>
          new Promise<ReturnType<typeof select>>((resolve) => {
            const principalId = text(
              where.OR?.find((c) => c.subject_kind === 'principal')?.subject_id,
            );
            resolve(select(text(where.tenant_id), principalId));
          }),
      ),
    },
    organizations: {
      findFirst: jest.fn(({ where }: { where: Where }) => {
        const owner = LEAVES[String(where.id)];
        if (!owner) return Promise.resolve(null);
        if (!mutations.ignoreTenantPredicate && owner !== where.tenant_id)
          return Promise.resolve(null);
        return Promise.resolve({ id: where.id });
      }),
    },
    tenants: {
      findUnique: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(tenantStatus[String(where.id)] ?? null),
      ),
    },
    audit_logs: {
      create: jest.fn(({ data }: { data: Row }) => {
        audits.push(data);
        return Promise.resolve(data);
      }),
    },
    $queryRaw: jest.fn(async (sql: Sql) => {
      const text: string = (sql.strings ?? []).join('?');
      if (text.includes('INSERT INTO public.authority_generations'))
        return bump(sql.values);
      if (text.includes('FOR SHARE')) {
        const [tenantId, , principalId] = sql.values as string[];
        return select(tenantId, principalId);
      }
      throw new Error(`unmodelled SQL: ${text}`);
    }),
  };

  client.$transaction = async (fn: (tx: Row) => Promise<unknown>) => {
    let release!: () => void;
    const previous = lockTail;
    if (!mutations.nonAtomicBump) {
      lockTail = previous.then(
        () => new Promise<void>((resolve) => (release = resolve)),
      );
      await previous;
    }
    const before = new Map([...rows].map(([k, v]) => [k, { ...v }]));
    const auditCount = audits.length;
    try {
      return await fn(client);
    } catch (error) {
      rows.clear();
      before.forEach((v, k) => rows.set(k, v));
      audits.length = auditCount;
      throw error;
    } finally {
      if (release) release();
    }
  };

  /** Copy of one tenant's generation rows, as a backup would hold them. */
  const backup = (tenantId: string) =>
    [...rows.values()]
      .filter((r) => r.tenant_id === tenantId)
      .map((r) => ({ ...r }));

  /**
   * Restore one tenant's rows. The real trigger refuses lowering a generation
   * (and DELETE); the whole restore is refused, nothing is half-applied.
   */
  const restore = (tenantId: string, saved: GenRow[]) => {
    const current = [...rows.values()].filter((r) => r.tenant_id === tenantId);
    if (!mutations.allowGenerationDecrease) {
      for (const live of current) {
        const old = saved.find(
          (s) =>
            s.subject_kind === live.subject_kind &&
            s.subject_id === live.subject_id,
        );
        if (!old || old.generation < live.generation) {
          throw new Error('authority generation may not decrease');
        }
      }
    }
    current.forEach((r) =>
      rows.delete(key(r.tenant_id, r.subject_kind, r.subject_id)),
    );
    saved.forEach((r) =>
      rows.set(key(r.tenant_id, r.subject_kind, r.subject_id), { ...r }),
    );
  };

  const generations = () =>
    new AuthorityGenerationService(client as PrismaService & Row);
  return {
    prisma: client,
    rows,
    audits,
    tenantStatus,
    backup,
    restore,
    generations,
  };
}

/**
 * Shared quota store for two instances: a FOR UPDATE on the tenant row waits
 * for the previous holder to commit. `noRowLock` is the mutation that removes
 * the lock (both instances then read the same free unit).
 */
export function makeQuotaDb(
  caps: Record<string, number | null>,
  live: Record<string, number>,
  noRowLock = false,
) {
  const reservations: Row[] = [];
  let lockTail: Promise<void> = Promise.resolve();
  const transaction = async (fn: (tx: Row) => Promise<unknown>) => {
    let release: (() => void) | null = null;
    const tx: Row = {
      $queryRaw: jest.fn(async (sql: Sql) => {
        const tenantId = String(sql.values[0]);
        if (!noRowLock) {
          const previous = lockTail;
          lockTail = previous.then(
            () => new Promise<void>((resolve) => (release = resolve)),
          );
          await previous;
        } else {
          await tick();
        }
        return tenantId in caps
          ? [{ max_students: caps[tenantId], max_staff: caps[tenantId] }]
          : [];
      }),
      students: {
        count: jest.fn(({ where }: { where: Where }) =>
          Promise.resolve(live[String(where.tenant_id)] ?? 0),
        ),
      },
      staff: { count: jest.fn(() => Promise.resolve(0)) },
      quota_reservations: {
        findUnique: jest.fn(
          ({
            where,
          }: {
            where: {
              tenant_id_intent_id: { tenant_id: string; intent_id: string };
            };
          }) => {
            const { tenant_id, intent_id } = where.tenant_id_intent_id;
            return Promise.resolve(
              reservations.find(
                (r) => r.tenant_id === tenant_id && r.intent_id === intent_id,
              ) ?? null,
            );
          },
        ),
        aggregate: jest.fn(async ({ where }: { where: Where }) => {
          const units = reservations
            .filter(
              (r) =>
                r.tenant_id === where.tenant_id &&
                r.counter_key === where.counter_key &&
                r.state === where.state,
            )
            .reduce((n, r) => n + Number(r.units), 0);
          // Without the lock the read happens, then the other instance reads too.
          if (noRowLock) await tick();
          return { _sum: { units: units || null } };
        }),
        create: jest.fn(({ data }: { data: Row }) => {
          const row = { id: `res-${reservations.length + 1}`, ...data };
          reservations.push(row);
          return Promise.resolve(row);
        }),
      },
    };
    try {
      return await fn(tx);
    } finally {
      if (release) (release as () => void)();
    }
  };
  const prisma = {
    $transaction: transaction,
    quota_reservations: {
      findFirst: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(
          reservations.find(
            (r) => r.id === where.id && r.tenant_id === where.tenant_id,
          ) ?? null,
        ),
      ),
      updateMany: jest.fn(({ where, data }: { where: Where; data: Row }) => {
        const row = reservations.find(
          (r) =>
            r.id === where.id &&
            r.tenant_id === where.tenant_id &&
            r.state === where.state,
        );
        if (!row) return Promise.resolve({ count: 0 });
        Object.assign(row, data);
        return Promise.resolve({ count: 1 });
      }),
    },
  };
  return { prisma, reservations };
}
