/**
 * In-memory Prisma double for the feature 43 (BPA-WORK-AND-LEAVE) behaviour and
 * acceptance suites. It keeps state, enforces the unique keys the migration
 * declares (a clash answers like Prisma's P2002), serialises transactions that
 * take the same advisory lock, and rolls back a failed transaction.
 *
 * What it deliberately does NOT model: the EXCLUDE, CHECK, append-only and
 * ledger triggers of the migration. Those database-only guarantees are proved
 * by direct SQL against PostgreSQL (migration proof), not re-implemented here.
 */
import { randomUUID } from 'node:crypto';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import { DECORATORS } from '@nestjs/swagger';
import { ROLES_KEY } from '../../src/auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../../src/auth/skip-roles.decorator';
import { LeaveController } from '../../src/staff/leave/leave.controller';
import { LeaveService } from '../../src/staff/leave/leave.service';
import { LeaveRequestsService } from '../../src/staff/leave/leave-requests.service';
import { LeaveBalanceService } from '../../src/staff/leave/leave-balance.service';
import { LeaveBalanceTxHelper } from '../../src/staff/leave/leave-balance-tx.helper';
import { LeaveSelfStaffHelper } from '../../src/staff/leave/leave-self-staff.helper';
import { StaffHodController } from '../../src/staff/staff-hod.controller';
import { WorkAndLeaveController } from '../../src/staff/work-and-leave.controller';
import { WorkAndLeaveHelper } from '../../src/staff/work-and-leave.helper';
import { ValidationPipe, type Type } from '@nestjs/common';
import {
  type WlActor,
  type WorkLeaveException,
} from '../../src/staff/dto/work-and-leave.dto';

// ───────────────────────────── in-memory Prisma double ─────────────────────────────

export type Row = Record<string, unknown>;

export class Dec {
  constructor(readonly n: number) {}
  toFixed(digits: number): string {
    return this.n.toFixed(digits);
  }
}

const DECIMALS = new Set([
  'days',
  'requested_days',
  'decided_days',
  'approved_days',
  'quantity',
]);

/** Unique keys declared by the migration; a clash answers like Prisma's P2002. */
const UNIQUE: Record<string, string[][]> = {
  employment_term_versions: [
    ['tenant_id', 'organization_id', 'staff_id', 'version'],
    ['tenant_id', 'intent_id'],
  ],
  employment_notice_acknowledgements: [
    ['term_version_id', 'kind'],
    ['tenant_id', 'intent_id'],
  ],
  work_schedule_versions: [
    ['tenant_id', 'organization_id', 'staff_id', 'version'],
    ['tenant_id', 'intent_id'],
    ['tenant_id', 'publish_intent_id'],
  ],
  time_observations: [['tenant_id', 'intent_id']],
  timesheets: [
    ['tenant_id', 'organization_id', 'staff_id', 'period_start', 'period_end'],
    ['tenant_id', 'intent_id'],
  ],
  timesheet_versions: [
    ['timesheet_id', 'version'],
    ['tenant_id', 'intent_id'],
  ],
  leave_decisions: [['leave_request_version_id'], ['tenant_id', 'intent_id']],
  leave_request_versions: [
    ['leave_request_id', 'version'],
    ['tenant_id', 'intent_id'],
  ],
  leave_balance_ledger: [['tenant_id', 'staff_id', 'intent_id']],
  performance_assessment_versions: [
    ['assessment_id', 'version'],
    ['tenant_id', 'intent_id'],
  ],
  performance_responses: [['tenant_id', 'intent_id']],
  payroll_time_inputs: [['tenant_id', 'intent_id']],
  leave_policy_versions: [
    ['tenant_id', 'organization_id', 'version'],
    ['tenant_id', 'intent_id'],
  ],
  manual_emergency_leave_records: [['tenant_id', 'intent_id']],
  performance_criteria_versions: [
    ['tenant_id', 'organization_id', 'version'],
    ['tenant_id', 'intent_id'],
  ],
};

const DEFAULTS: Record<string, () => Row> = {
  staff_leave_requests: () => ({
    version: 1,
    status: 'pending',
    created_at: new Date(),
    approved_by: null,
    approved_at: null,
    rejection_reason: null,
    handover_notes: null,
    decided_days: null,
    requested_days: null,
    reason_category: null,
    designated_decider_user_id: null,
    supporting_document_url: null,
  }),
  capture_capabilities: () => ({
    enabled: false,
    impact_assessment_id: null,
    accessible_alternative_id: null,
  }),
  time_observations: () => ({
    recorded_at: new Date(),
    corrects_id: null,
    note: null,
    capture_capability_id: null,
  }),
  timesheets: () => ({ current_version: 1 }),
  timesheet_versions: () => ({
    approved_by: null,
    approved_at: null,
    prior_version_id: null,
    reason: null,
  }),
  employment_term_versions: () => ({
    effective_to: null,
    superseded_by_id: null,
    prior_version_id: null,
    corrects_version_id: null,
    schedule_ref: null,
    location_ref: null,
    compensation_ref: null,
    benefits_ref: null,
    notice_ref: null,
    created_at: new Date(),
  }),
  work_schedule_versions: () => ({
    effective_to: null,
    status: 'DRAFT',
    notice_ref: null,
    notice_recorded_at: null,
    published_by: null,
    published_at: null,
    prior_version_id: null,
  }),
  performance_assessments: () => ({ current_version: 1 }),
  manual_emergency_leave_records: () => ({
    reconciled_request_id: null,
    reconciled_at: null,
    reconciled_by: null,
  }),
  leave_evidence: () => ({ created_at: new Date() }),
};

/** Run `fn` inside a promise so a synchronous throw rejects, like Prisma. */
function defer<T>(fn: () => T): Promise<Awaited<T>> {
  return new Promise((resolve) => resolve(fn() as Awaited<T>));
}

function unwrap(value: unknown): unknown {
  if (value instanceof Dec) return value.n;
  if (value instanceof Date) return value.getTime();
  if (value === undefined) return null;
  return value;
}

function test(value: unknown, cond: unknown): boolean {
  if (cond === null) return unwrap(value) === null;
  if (
    cond instanceof Date ||
    cond instanceof Dec ||
    typeof cond !== 'object' ||
    Array.isArray(cond)
  ) {
    return unwrap(value) === unwrap(cond);
  }
  const insensitive = (cond as Row).mode === 'insensitive';
  const comparable = (input: unknown): unknown => {
    const unwrapped = unwrap(input);
    return insensitive && typeof unwrapped === 'string'
      ? unwrapped.toLowerCase()
      : unwrapped;
  };
  return Object.entries(cond as Row).every(([op, arg]) => {
    const v = comparable(value);
    switch (op) {
      case 'mode':
        if (arg !== 'insensitive' && arg !== 'default') {
          throw new Error(`fake prisma: unsupported query mode ${String(arg)}`);
        }
        return true;
      case 'in':
        return (arg as unknown[]).map(comparable).includes(v);
      case 'lt':
        return v !== null && (v as number) < (unwrap(arg) as number);
      case 'lte':
        return v !== null && (v as number) <= (unwrap(arg) as number);
      case 'gt':
        return v !== null && (v as number) > (unwrap(arg) as number);
      case 'gte':
        return v !== null && (v as number) >= (unwrap(arg) as number);
      case 'startsWith':
        return typeof v === 'string' && v.startsWith(comparable(arg) as string);
      case 'not':
        return !test(v, comparable(arg));
      default:
        throw new Error(`fake prisma: unsupported operator ${op}`);
    }
  });
}

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'OR') return (cond as Row[]).some((w) => matches(row, w));
    if (key === 'AND')
      return ([] as Row[]).concat(cond as Row[]).every((w) => matches(row, w));
    if (key === 'NOT') return !matches(row, cond as Row);
    return test(row[key], cond);
  });
}

function toStored(table: string, data: Row): Row {
  const out: Row = {};
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue;
    if (DECIMALS.has(key) && value !== null)
      out[key] = new Dec(Number(value instanceof Dec ? value.n : value));
    else out[key] = value;
  }
  void table;
  return out;
}

class Gate {
  private waiting: Array<() => void> = [];
  private held = false;
  async acquire(): Promise<void> {
    if (!this.held) {
      this.held = true;
      return;
    }
    await new Promise<void>((resolve) => this.waiting.push(resolve));
  }
  release(): void {
    const next = this.waiting.shift();
    if (next) next();
    else this.held = false;
  }
}

/** A call about to run against the double; a defined return value replaces it. */
export interface Intercepted {
  table: string;
  op: string;
  args: Row;
  inTxn: boolean;
}

export class MemoryDb {
  tables: Record<string, Row[]> = {};
  writes: string[] = [];
  /** Test hook: return a defined value to answer the call instead of the double. */
  intercept?: (call: Intercepted) => unknown;
  gates = new Map<string, Gate>();
  gate(key: string): Gate {
    let gate = this.gates.get(key);
    if (!gate) {
      gate = new Gate();
      this.gates.set(key, gate);
    }
    return gate;
  }
  rows(table: string): Row[] {
    return (this.tables[table] ??= []);
  }
}

interface Txn {
  undo: Array<() => void>;
  locks: Gate[];
}

export function uniqueError(fields: string[]): Error {
  return Object.assign(new Error('Unique constraint failed'), {
    code: 'P2002',
    meta: {
      driverAdapterError: {
        cause: { originalCode: '23505', constraint: { fields } },
      },
    },
  });
}

export function makeClient(db: MemoryDb, txn?: Txn): Row {
  const delegate = (table: string) => {
    const select = (row: Row, args: Row): Row => {
      let out: Row = { ...row };
      if (args.select) {
        out = {};
        for (const k of Object.keys(args.select)) out[k] = row[k];
      }
      if (args.include && (args.include as Row).staff) {
        const staff = db.rows('staff').find((s) => s.id === row.staff_id);
        out.staff = staff
          ? { id: staff.id, staff_number: null, profiles: null }
          : null;
      }
      return out;
    };
    const filter = (args: Row): Row[] => {
      let rows = db.rows(table).filter((r) => matches(r, args.where as Row));
      const orderBy = ([] as Row[]).concat((args.orderBy as Row | Row[]) ?? []);
      for (const order of [...orderBy].reverse()) {
        const [field, dir] = Object.entries(order)[0] as [string, string];
        rows = [...rows].sort((a, b) => {
          const av = unwrap(a[field]) as number;
          const bv = unwrap(b[field]) as number;
          const cmp = av < bv ? -1 : av > bv ? 1 : 0;
          return dir === 'desc' ? -cmp : cmp;
        });
      }
      if (args.cursor) {
        const at = rows.findIndex((r) => r.id === (args.cursor as Row).id);
        rows = rows.slice(Math.max(at, 0) + ((args.skip as number) ?? 0));
      } else if (args.skip) rows = rows.slice(args.skip as number);
      if (args.take !== undefined) rows = rows.slice(0, args.take as number);
      return rows;
    };
    const record = (undo: () => void) => {
      txn?.undo.push(undo);
      db.writes.push(table);
    };
    // wl_leave_ledger_guard (BEFORE INSERT): a debit may not take the SUM
    // below zero; it runs before the unique index, as in the migration.
    const guardLedgerBalance = (candidate: Row) => {
      const days = (candidate.days as Dec).n;
      if (days >= 0) return;
      const total = db
        .rows(table)
        .filter(
          (r) =>
            r.tenant_id === candidate.tenant_id &&
            r.organization_id === candidate.organization_id &&
            r.staff_id === candidate.staff_id &&
            r.leave_type_ref === candidate.leave_type_ref,
        )
        .reduce((sum, r) => sum + ((r.days as Dec).n ?? 0), 0);
      if (total + days < 0)
        throw Object.assign(new Error('leave balance would become negative'), {
          meta: { driverAdapterError: { cause: { originalCode: '23514' } } },
        });
    };
    const checkUnique = (candidate: Row) => {
      for (const fields of UNIQUE[table] ?? []) {
        if (
          fields.some(
            (f) => candidate[f] === undefined || candidate[f] === null,
          )
        )
          continue;
        const clash = db
          .rows(table)
          .find((r) =>
            fields.every((f) => unwrap(r[f]) === unwrap(candidate[f])),
          );
        if (clash) throw uniqueError(fields);
      }
    };
    const ops: Record<string, (args: Row) => Promise<unknown>> = {
      findFirst: (args: Row = {}) =>
        defer(() => {
          const r = filter({ ...args, take: undefined })[0];
          return r ? select(r, args) : null;
        }),
      findUnique: (args: Row = {}) =>
        defer(() => {
          const r = filter(args)[0];
          return r ? select(r, args) : null;
        }),
      findMany: (args: Row = {}) =>
        defer(() => filter(args).map((r) => select(r, args))),
      count: (args: Row = {}) =>
        defer(
          () =>
            db.rows(table).filter((r) => matches(r, args.where as Row)).length,
        ),
      create: (args: Row) =>
        defer(() => {
          const data = toStored(table, args.data as Row);
          const row: Row = {
            id: randomUUID(),
            ...(DEFAULTS[table]?.() ?? {}),
            created_at: new Date(),
            ...data,
          };
          if (table === 'leave_balance_ledger') guardLedgerBalance(row);
          checkUnique(row);
          db.rows(table).push(row);
          record(() => {
            const i = db.rows(table).indexOf(row);
            if (i >= 0) db.rows(table).splice(i, 1);
          });
          return select(row, args);
        }),
      updateMany: (args: Row) =>
        defer(() => {
          const hits = db
            .rows(table)
            .filter((r) => matches(r, args.where as Row));
          for (const row of hits) {
            const before = { ...row };
            Object.assign(row, toStored(table, args.data as Row));
            record(() => {
              Object.keys(row).forEach((k) => delete row[k]);
              Object.assign(row, before);
            });
          }
          return { count: hits.length };
        }),
      upsert: (args: Row) =>
        defer(() => {
          const compound = Object.values(args.where as Row)[0] as Row;
          const found = db.rows(table).find((r) => matches(r, compound));
          if (found) {
            const before = { ...found };
            Object.assign(found, toStored(table, args.update as Row));
            record(() => {
              Object.keys(found).forEach((k) => delete found[k]);
              Object.assign(found, before);
            });
            return { ...found };
          }
          const row: Row = {
            id: randomUUID(),
            ...(DEFAULTS[table]?.() ?? {}),
            created_at: new Date(),
            ...toStored(table, args.create as Row),
          };
          db.rows(table).push(row);
          record(() => {
            const i = db.rows(table).indexOf(row);
            if (i >= 0) db.rows(table).splice(i, 1);
          });
          return { ...row };
        }),
      aggregate: (args: Row) =>
        defer(() => {
          const rows = db
            .rows(table)
            .filter((r) => matches(r, args.where as Row));
          const sum = rows.reduce(
            (s, r) => s + ((r.days as Dec | undefined)?.n ?? 0),
            0,
          );
          return {
            _sum: {
              days: rows.length ? new Dec(Math.round(sum * 100) / 100) : null,
            },
          };
        }),
      groupBy: (args: Row) =>
        defer(() => {
          const by = args.by as string[];
          const groups = new Map<string, Row & { n: number }>();
          for (const r of db
            .rows(table)
            .filter((x) => matches(x, args.where as Row))) {
            const key = by.map((b) => String(r[b])).join('|');
            const g =
              groups.get(key) ??
              Object.assign(Object.fromEntries(by.map((b) => [b, r[b]])), {
                n: 0,
              });
            g.n += (r.days as Dec).n;
            groups.set(key, g);
          }
          return [...groups.values()].map((g) => ({
            ...Object.fromEntries(by.map((b) => [b, g[b]])),
            _sum: { days: new Dec(Math.round(g.n * 100) / 100) },
          }));
        }),
    };
    return Object.fromEntries(
      Object.entries(ops).map(([op, run]) => [
        op,
        (args: Row) =>
          defer(() => {
            const answer = db.intercept?.({
              table,
              op,
              args: args ?? {},
              inTxn: txn !== undefined,
            });
            return answer !== undefined ? answer : run(args);
          }),
      ]),
    );
  };

  const client: Row = {
    $connect: () => Promise.resolve(undefined),
    $executeRaw: async (
      strings: TemplateStringsArray,
      ...values: unknown[]
    ) => {
      if (strings.join('?').includes('pg_advisory_xact_lock') && txn) {
        const gate = db.gate(String(values[0]));
        // Advisory locks are re-entrant within the session that holds them.
        if (!txn.locks.includes(gate)) {
          await gate.acquire();
          txn.locks.push(gate);
        }
      }
      return 1;
    },
    // SELECT ... FOR UPDATE: a row lock keyed by the first bound value (the
    // row id), held to the end of the transaction like the real lock.
    $queryRaw: async (strings: TemplateStringsArray, ...values: unknown[]) => {
      if (strings.join('?').includes('FOR UPDATE') && txn) {
        const gate = db.gate(`row:${String(values[0])}`);
        if (!txn.locks.includes(gate)) {
          await gate.acquire();
          txn.locks.push(gate);
        }
      }
      return [];
    },
    $transaction: async (cb: (tx: Row) => Promise<unknown>) => {
      const own: Txn = { undo: [], locks: [] };
      try {
        const out = await cb(makeClient(db, own));
        return out;
      } catch (error) {
        for (const undo of own.undo.reverse()) undo();
        throw error;
      } finally {
        own.locks.forEach((g) => g.release());
      }
    },
  };
  return new Proxy(client, {
    get: (target, prop: string) =>
      prop in target ? target[prop] : delegate(prop),
  });
}

// ───────────────────────────────────── fixtures ─────────────────────────────────────

export const T = 'aaaaaaaa-0000-0000-0000-000000000001';
export const O1 = 'a1a1a1a1-0000-0000-0000-000000000001';
export const O2 = 'a2a2a2a2-0000-0000-0000-000000000002';
export const S1 = '51000000-0000-0000-0000-000000000001'; // teacher in O1
export const S2 = '51000000-0000-0000-0000-000000000002'; // teacher in O1
export const S3 = '51000000-0000-0000-0000-000000000003'; // the head of department's own staff row
export const S4 = '51000000-0000-0000-0000-000000000004'; // HR officer's own staff row (user HRU)
export const SX = '52000000-0000-0000-0000-000000000001'; // teacher in the sibling leaf O2
export const U1 = 'c1000000-0000-0000-0000-000000000001';
export const U2 = 'c1000000-0000-0000-0000-000000000002';
export const UX = 'c2000000-0000-0000-0000-000000000001';
export const ADMIN = 'ad000000-0000-0000-0000-000000000001'; // admin of O1
export const HOD = 'a0000000-0000-0000-0000-000000000003'; // HOD of O1 (staff row S3)
export const HOD2 = 'a0000000-0000-0000-0000-000000000005'; // a second HOD of O1 (no staff row)
export const ADMIN_X = 'ad000000-0000-0000-0000-000000000002'; // admin of the sibling leaf O2
export const HRU = 'ad000000-0000-0000-0000-000000000006'; // admin of O1 who is ALSO staff (S4)
/** An admin whose only role row has organization_id NULL: legacy debt, grants nothing. */
export const ROOT = 'ad000000-0000-0000-0000-000000000003';
/** A principal with EXPLICIT role rows on both sibling leaves O1 and O2. */
export const HQ = 'ad000000-0000-0000-0000-000000000004';
// A second tenant (T2) with its own leaf, teacher and admin, for isolation probes.
export const T2 = 'bbbbbbbb-0000-0000-0000-000000000002';
export const OT = 'b1b1b1b1-0000-0000-0000-000000000001'; // the leaf of T2
export const ST = '53000000-0000-0000-0000-000000000001'; // teacher in OT
export const UT = 'c3000000-0000-0000-0000-000000000001'; // user of ST
export const ADMIN_T2 = 'ad000000-0000-0000-0000-000000000005'; // admin of OT
export const actor = (userId: string): WlActor => ({ tenantId: T, userId });
/** An actor of an explicit tenant (the second tenant for isolation probes). */
export const actorIn = (tenantId: string, userId: string): WlActor => ({
  tenantId,
  userId,
});

export interface World {
  db: MemoryDb;
  wl: WorkAndLeaveController;
  hod: StaffHodController;
  leave: LeaveController;
  helper: WorkAndLeaveHelper;
  leaveService: LeaveService;
  requests: LeaveRequestsService;
  balance: LeaveBalanceService;
  ledger: LeaveBalanceTxHelper;
  selfStaff: LeaveSelfStaffHelper;
  prisma: ReturnType<typeof makeClient>;
  flags: { isEnabled: jest.Mock };
  rows: (table: string) => Row[];
}

export function createWorld(): World {
  const db = new MemoryDb();
  const seed = (table: string, rows: Row[]) => db.rows(table).push(...rows);
  seed('tenants', [
    { id: T, timezone: 'Africa/Nairobi' },
    { id: T2, timezone: 'Africa/Nairobi' },
  ]);
  seed('organizations', [
    { id: O1, tenant_id: T },
    { id: O2, tenant_id: T },
    { id: OT, tenant_id: T2 },
  ]);
  const staff = (
    id: string,
    org: string,
    user: string,
    tenant: string = T,
  ): Row => ({
    id,
    tenant_id: tenant,
    organization_id: org,
    user_id: user,
    profile_id: null,
    deleted_at: null,
  });
  seed('staff', [
    staff(S1, O1, U1),
    staff(S2, O1, U2),
    staff(S3, O1, HOD),
    staff(S4, O1, HRU),
    staff(SX, O2, UX),
    staff(ST, OT, UT, T2),
  ]);
  const role = (
    user: string,
    org: string | null,
    name: string,
    tenant: string = T,
  ): Row => ({
    user_id: user,
    tenant_id: tenant,
    organization_id: org,
    role: name,
  });
  seed('user_roles', [
    role(ADMIN, O1, 'admin'),
    role(HRU, O1, 'admin'),
    role(HOD, O1, 'hod'),
    role(HOD2, O1, 'hod'),
    role(ADMIN_X, O2, 'admin'),
    role(ROOT, null, 'admin'),
    role(HQ, O1, 'principal'),
    role(HQ, O2, 'principal'),
    role(U1, O1, 'teacher'),
    role(U2, O1, 'teacher'),
    role(ADMIN_T2, OT, 'admin', T2),
    role(UT, OT, 'teacher', T2),
  ]);
  const prisma = makeClient(db);
  const flags = { isEnabled: jest.fn().mockResolvedValue(true) };
  const helper = new WorkAndLeaveHelper(prisma as never, flags as never);
  const ledger = new LeaveBalanceTxHelper();
  const selfStaff = new LeaveSelfStaffHelper(prisma as never);
  const requests = new LeaveRequestsService(prisma as never, ledger, selfStaff);
  const balance = new LeaveBalanceService(prisma as never, ledger, selfStaff);
  const leaveService = new LeaveService(
    requests,
    balance,
    selfStaff,
    flags as never,
  );
  return {
    db,
    helper,
    leaveService,
    requests,
    balance,
    ledger,
    selfStaff,
    prisma,
    flags,
    wl: new WorkAndLeaveController(helper),
    hod: new StaffHodController({} as never, helper),
    leave: new LeaveController(leaveService),
    rows: (table) => db.rows(table),
  };
}

/** Seed a payroll cohort of the leaf (frozen unless stated) and return its id. */
export function frozenCohort(
  w: World,
  status: 'FROZEN' | 'OPEN' = 'FROZEN',
  organizationId: string = O1,
  id: string = randomUUID(),
  tenantId: string = T,
): string {
  w.rows('payroll_cohorts').push({
    id,
    tenant_id: tenantId,
    organization_id: organizationId,
    status,
    frozen_at: status === 'FROZEN' ? new Date() : null,
  });
  return id;
}

/** Run a call that must be refused with the given status (and code). */
export async function refused(
  call: () => Promise<unknown>,
  status: number,
  code?: string,
): Promise<WorkLeaveException> {
  try {
    await call();
  } catch (error) {
    expect((error as WorkLeaveException).getStatus()).toBe(status);
    if (code) expect((error as WorkLeaveException).code).toBe(code);
    return error as WorkLeaveException;
  }
  throw new Error(`expected a ${status} refusal but the call succeeded`);
}

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

/** Validate a body the way the global pipe does (unknown fields are refused). */
export function validates(dto: Type<unknown>, body: object): Promise<unknown> {
  return pipe.transform(body, { type: 'body', metatype: dto });
}

export const intent = (): string => randomUUID();

/** One controller route as the framework will register it. */
export interface RouteInfo {
  handler: string;
  verb: string;
  path: string;
  roles: string[] | undefined;
  selfService: boolean;
  deprecated: boolean;
}

/** Read the route table of a controller class from its decorator metadata. */
export function routesOf(controller: { prototype: object }): RouteInfo[] {
  const proto = controller.prototype as Record<string, unknown>;
  return Object.getOwnPropertyNames(proto)
    .filter(
      (name) => typeof proto[name] === 'function' && name !== 'constructor',
    )
    .flatMap((name) => {
      const fn = proto[name] as object;
      const verb = Reflect.getMetadata(METHOD_METADATA, fn) as
        RequestMethod | undefined;
      if (verb === undefined) return [];
      const operation = Reflect.getMetadata(DECORATORS.API_OPERATION, fn) as
        { deprecated?: boolean } | undefined;
      return [
        {
          handler: name,
          verb: RequestMethod[verb],
          path: String(Reflect.getMetadata(PATH_METADATA, fn) ?? ''),
          roles: Reflect.getMetadata(ROLES_KEY, fn) as string[] | undefined,
          selfService: Reflect.getMetadata(SKIP_ROLES_KEY, fn) === true,
          deprecated: operation?.deprecated === true,
        },
      ];
    });
}

/** `VERB path` of every route of the given controllers. */
export function routeLines(...controllers: Array<{ prototype: object }>) {
  return controllers.flatMap((c) =>
    routesOf(c).map((r) => `${r.verb} ${r.path}`),
  );
}
