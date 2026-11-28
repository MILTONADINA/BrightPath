/**
 * In-memory Prisma double for the device behaviour specs (FR-011, US-20.2).
 * It implements only the calls the device module makes, honours equality,
 * `in`, `notIn`, `gt` and `OR` filters, enforces the migration's unique keys
 * with P2002 and rolls a failed $transaction back, so the specs exercise the
 * real predicates, compare-and-set and replay paths rather than stubs.
 * Test support only; never imported by production code.
 */
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';

type Row = Record<string, unknown>;

/** Range and sort columns are numbers, strings or dates (dates by instant). */
const sortKey = (value: unknown) =>
  (value instanceof Date ? value.getTime() : value) as number | string;

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'OR') return (cond as Row[]).some((w) => matches(row, w));
    if (key === 'AND') return (cond as Row[]).every((w) => matches(row, w));
    if (cond !== null && typeof cond === 'object' && !(cond instanceof Date)) {
      if ('in' in cond) return (cond.in as unknown[]).includes(row[key]);
      if ('notIn' in cond) return !(cond.notIn as unknown[]).includes(row[key]);
      if ('gt' in cond) return sortKey(row[key]) > sortKey(cond.gt);
      return false;
    }
    return row[key] === cond;
  });
}

function pick(row: Row, select?: Row): Row {
  if (!select) return { ...row };
  return Object.fromEntries(
    Object.keys(select)
      .filter((k) => select[k])
      .map((k) => [k, row[k]]),
  );
}

function uniqueViolation(target: string[]) {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
    meta: { target },
  });
}

function table(rows: Row[], uniques: string[][], defaults: () => Row) {
  return {
    rows,
    findFirst(args: { where?: Row; select?: Row }) {
      const row = rows.find((r) => matches(r, args.where));
      return Promise.resolve(row ? pick(row, args.select) : null);
    },
    findFirstOrThrow(args: { where?: Row; select?: Row }) {
      const row = rows.find((r) => matches(r, args.where));
      if (!row) return Promise.reject(new Error('NotFound'));
      return Promise.resolve(pick(row, args.select));
    },
    findMany(args: {
      where?: Row;
      select?: Row;
      orderBy?: Row[] | Row;
      take?: number;
      cursor?: { id: string };
      skip?: number;
    }) {
      let out = rows.filter((r) => matches(r, args.where));
      const order = Array.isArray(args.orderBy)
        ? args.orderBy
        : args.orderBy
          ? [args.orderBy]
          : [];
      out = [...out].sort((a, b) => {
        for (const o of order) {
          const [k, dir] = Object.entries(o)[0] as [string, 'asc' | 'desc'];
          const av = sortKey(a[k]);
          const bv = sortKey(b[k]);
          if (av < bv) return dir === 'asc' ? -1 : 1;
          if (av > bv) return dir === 'asc' ? 1 : -1;
        }
        return 0;
      });
      if (args.cursor) {
        const at = out.findIndex((r) => r.id === args.cursor!.id);
        out = at < 0 ? [] : out.slice(at + (args.skip ?? 0));
      }
      return Promise.resolve(
        out.slice(0, args.take ?? out.length).map((r) => pick(r, args.select)),
      );
    },
    count(args: { where?: Row }) {
      return Promise.resolve(rows.filter((r) => matches(r, args.where)).length);
    },
    create(args: { data: Row; select?: Row }) {
      const row = { ...defaults(), ...args.data };
      for (const key of uniques) {
        if (rows.some((r) => key.every((k) => r[k] === row[k])))
          return Promise.reject(uniqueViolation(key));
      }
      rows.push(row);
      return Promise.resolve(pick(row, args.select));
    },
    updateMany(args: { where?: Row; data: Row }) {
      const hit = rows.filter((r) => matches(r, args.where));
      for (const r of hit) Object.assign(r, args.data);
      return Promise.resolve({ count: hit.length });
    },
  };
}

export function createFakeIctPrisma() {
  let tick = Date.parse('2026-11-12T08:00:00.000Z');
  const now = () => new Date((tick += 1000));
  const state = {
    ict_devices: [] as Row[],
    ict_device_custody_events: [] as Row[],
    audit_logs: [] as Row[],
    organizations: [] as Row[],
    user_roles: [] as Row[],
  };
  const custodyEvents = table(
    state.ict_device_custody_events,
    [
      ['tenant_id', 'intent_id'],
      ['device_id', 'sequence_no'],
    ],
    () => ({ id: randomUUID(), effective_at: now(), created_at: now() }),
  );
  // Custody events are append-only: the double refuses UPDATE like the trigger.
  custodyEvents.updateMany = () => {
    return Promise.reject(new Error('ict.device_custody_append_only'));
  };
  const models = {
    ict_devices: table(
      state.ict_devices,
      [
        ['tenant_id', 'asset_tag'],
        ['tenant_id', 'intent_id'],
      ],
      () => ({
        id: randomUUID(),
        created_at: now(),
        updated_at: now(),
      }),
    ),
    ict_device_custody_events: custodyEvents,
    audit_logs: table(state.audit_logs, [], () => ({ id: randomUUID() })),
    organizations: table(state.organizations, [], () => ({ id: randomUUID() })),
    user_roles: table(state.user_roles, [], () => ({ id: randomUUID() })),
  };
  // The transaction client is the same object, $transaction included.
  const transaction = async (fn: (tx: typeof models) => Promise<unknown>) => {
    const snapshot = Object.fromEntries(
      Object.entries(state).map(([k, rows]) => [
        k,
        rows.map((r) => ({ ...r })),
      ]),
    );
    try {
      return await fn(models);
    } catch (error) {
      for (const [k, rows] of Object.entries(snapshot)) {
        state[k as keyof typeof state].splice(0, Infinity, ...rows);
      }
      throw error;
    }
  };
  const prisma = Object.assign(models, { $transaction: transaction });
  return { prisma, state };
}

/** Minimal AuditService double writing through the transaction client it is given. */
export function createFakeAudit() {
  return {
    async logAwait(
      params: Row,
      opts: {
        tx?: { audit_logs: { create(args: { data: Row }): Promise<unknown> } };
      } = {},
    ) {
      if (!opts.tx) throw new Error('device audit must be transactional');
      await opts.tx.audit_logs.create({
        data: {
          tenant_id: params.tenantId,
          user_id: params.userId,
          action: params.action,
          resource_type: params.resourceType,
          resource_id: params.resourceId,
          school_id: params.schoolId,
          changes: params.changes,
        },
      });
    },
  };
}

/** Grant source double returning exact capability rows for one actor. */
export function grantSourceFor(actorId: string, grants: Row[]) {
  return {
    listGrants: (_tenantId: string, id: string) =>
      Promise.resolve(id === actorId ? grants : []),
  };
}
