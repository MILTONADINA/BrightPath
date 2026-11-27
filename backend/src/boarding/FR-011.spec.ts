/* eslint-disable @typescript-eslint/no-explicit-any */
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { allocateBedAtomic } from './boarding-bed-allocation-write.helper';
import { BoardingAllocationsService } from './boarding-allocations.service';
import { listBoardingPlacements } from './boarding-placement-list.helper';
import { recordOccupancy } from './boarding-occupancy.helper';
import { listDormitoryOccupancy } from './boarding-occupancy-list.helper';
import {
  getRollCall,
  openRollCall,
  submitRollCall,
} from './boarding-roll-call.helper';
import {
  getWardenStats,
  listWardenAttendance,
  listWardenHouses,
} from './boarding-warden-dashboard.helper';
import {
  approveExeatWithCustodyCheck,
  recordCustodyReview,
  rejectExeatWithHistory,
} from './boarding-exeat-review.helper';
import { reopenLeaveForReview } from './boarding-leave-appeal.helper';
import { recordDeparture } from './boarding-exeat-departure.helper';
import { recordHandover } from './boarding-handover.helper';
import { createRecipientAuthorization } from './boarding-recipient-authorization.helper';
import { disputeRecipientAuthorization } from './boarding-recipient-dispute.helper';
import { recordExeatReturnTransition } from './boarding-exeat-return.helper';
import {
  listOpenReturnDiscrepancies,
  resolveReturnDiscrepancy,
} from './boarding-return-discrepancy.helper';
import { listReconciliationItems } from './boarding-reconciliation-items.helper';
import { resolveReconciliationItem } from './boarding-reconciliation-resolve.helper';
import {
  listWelfareEvents,
  recordWelfareEvent,
} from './boarding-welfare-event.helper';
import { getDormitoryDashboard } from './boarding-dormitory-dashboard.helper';
import { BoardingStatsService } from './boarding-stats.service';

/**
 * FR-011 (INV-TENANCY-001, ADR-006; SC-007): every boarding query and write
 * carries the caller's explicit tenant_id and the school-leaf organization_id
 * (directly, or through the learner/dormitory relation for tables that have no
 * organization column), because Prisma runs as service_role and bypasses RLS.
 * A resource of another tenant, or of a sibling leaf school in the same
 * tenant, is refused exactly like a resource that does not exist, and nothing
 * is written.
 */

const TENANT = '10000000-0000-4000-8000-000000000001';
const TENANT_B = '10000000-0000-4000-8000-000000000002';
const SCHOOL_A = '20000000-0000-4000-8000-000000000001';
const SCHOOL_B = '20000000-0000-4000-8000-000000000002';
const ACTOR = '30000000-0000-4000-8000-000000000001';
const LEARNER = '40000000-0000-4000-8000-000000000001';
const DORM = '50000000-0000-4000-8000-000000000001';
const ROOM = '60000000-0000-4000-8000-000000000001';
const LEAVE = '70000000-0000-4000-8000-000000000001';
const ROLL = '80000000-0000-4000-8000-000000000001';
const AUTH = '90000000-0000-4000-8000-000000000001';
const ITEM = 'a0000000-0000-4000-8000-000000000001';
const INTENT = 'b0000000-0000-4000-8000-000000000001';

const SCHOOL_A_SCOPE: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [SCHOOL_A],
};

const WRITE_OPS = new Set([
  'create',
  'createMany',
  'update',
  'updateMany',
  'delete',
  'deleteMany',
  'upsert',
]);

/**
 * Models with no organization column whose rows are tenant-level facts or are
 * reached only through a parent already read under the leaf predicate in the
 * same operation. They must still carry tenant_id.
 */
const TENANT_ONLY_MODELS = new Set([
  'audit_logs', // append-only tenant audit fact
  'academic_years', // tenant calendar
  'boarding_leave_decisions', // keyed by leave_id read under the learner leaf
  'organizations',
]);
/** Tables without an organization column: writes are bound by a prior scoped read. */
const NO_ORG_COLUMN_MODELS = new Set([
  'bed_allocations',
  'exeat_requests',
  'dormitory_rooms',
  'student_guardians',
  'hostel_allocations',
  'mess_bills',
]);

interface ModelCall {
  model: string;
  op: string;
  args: any;
}
interface RawCall {
  op: string;
  sql: string;
  values: unknown[];
}

type Mode = 'home' | 'foreign-tenant' | 'sibling-leaf' | 'missing';

function rowScope(mode: Mode): { tenant: string; org: string } {
  if (mode === 'foreign-tenant') return { tenant: TENANT_B, org: SCHOOL_B };
  if (mode === 'sibling-leaf') return { tenant: TENANT, org: SCHOOL_B };
  return { tenant: TENANT, org: SCHOOL_A };
}

function isLeaf(value: unknown): boolean {
  return (
    value === null ||
    typeof value !== 'object' ||
    value instanceof Date ||
    Prisma.Decimal.isDecimal(value)
  );
}

/** Every value found under `key` anywhere in `node`. */
function valuesAt(node: unknown, key: string, out: unknown[] = []): unknown[] {
  if (isLeaf(node)) return out;
  if (Array.isArray(node)) {
    for (const item of node) valuesAt(item, key, out);
    return out;
  }
  for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
    if (k === key) out.push(v);
    valuesAt(v, key, out);
  }
  return out;
}

function admits(predicate: unknown, value: string): boolean {
  if (typeof predicate === 'string') return predicate === value;
  if (predicate && typeof predicate === 'object') {
    const p = predicate as { in?: unknown; equals?: unknown };
    if (Array.isArray(p.in)) return p.in.includes(value);
    if (typeof p.equals === 'string') return p.equals === value;
    return true; // unknown shape: let the explicit assertions decide
  }
  return true;
}

function isOnly(predicate: unknown, value: string): boolean {
  if (typeof predicate === 'string') return predicate === value;
  if (predicate && typeof predicate === 'object') {
    const p = predicate as { in?: unknown; equals?: unknown };
    if (Array.isArray(p.in))
      return p.in.length > 0 && p.in.every((v) => v === value);
    if (typeof p.equals === 'string') return p.equals === value;
  }
  return false;
}

/** Only predicates and written values count; `select`/`orderBy` never scope. */
function scopedParts(args: any): unknown[] {
  return [args?.where, args?.data, args?.create, args?.update].filter(
    (part) => part !== undefined,
  );
}

function carriesTenant(args: unknown): boolean {
  const found = valuesAt(scopedParts(args), 'tenant_id');
  return found.length > 0 && found.every((v) => isOnly(v, TENANT));
}

function carriesLeaf(args: unknown): boolean {
  const found = valuesAt(scopedParts(args), 'organization_id');
  return found.length > 0 && found.every((v) => isOnly(v, SCHOOL_A));
}

function fixture(model: string, mode: Mode, overrides: Record<string, any>) {
  const { tenant, org } = rowScope(mode);
  const base: Record<string, any> = {
    id: `${model}-row`,
    tenant_id: tenant,
    organization_id: org,
    created_at: new Date('2026-03-01T00:00:00Z'),
  };
  const byModel: Record<string, Record<string, any>> = {
    students: { id: LEARNER, deleted_at: null },
    dormitories: { id: DORM, name: 'A', capacity: 10 },
    dormitory_rooms: { id: ROOM, dormitory_id: DORM, capacity: 4 },
    exeat_requests: {
      id: LEAVE,
      student_id: LEARNER,
      status: 'approved',
      leave_start: new Date('2026-03-02T00:00:00Z'),
      leave_end: new Date('2026-03-04T00:00:00Z'),
      approved_by: 'approver-1',
      approved_at: new Date('2026-03-01T12:00:00Z'),
      sign_out_by: 'warden-1',
      custody_fingerprint: 'f'.repeat(64),
      policy_version: 1,
    },
    boarding_roll_calls: {
      id: ROLL,
      dormitory_id: DORM,
      version: 1,
      roll_date: new Date('2026-03-01'),
    },
    boarding_recipient_authorizations: {
      id: AUTH,
      student_id: LEARNER,
      status: 'active',
    },
    bed_allocations: {
      student_id: LEARNER,
      dormitory_id: DORM,
      status: 'occupied',
    },
  };
  return { ...base, ...(byModel[model] ?? {}), ...(overrides[model] ?? {}) };
}

/** A row matches when every tenant/organization predicate in `where` admits it. */
function matches(where: unknown, mode: Mode): boolean {
  const { tenant, org } = rowScope(mode);
  return (
    valuesAt(where, 'tenant_id').every((p) => admits(p, tenant)) &&
    valuesAt(where, 'organization_id').every((p) => admits(p, org))
  );
}

/**
 * A recording PrismaService double that behaves like a database holding one
 * row per model in the given scope. Intent replay lookups find nothing.
 */
function recordingPrisma(mode: Mode, overrides: Record<string, any> = {}) {
  const calls: ModelCall[] = [];
  const raw: RawCall[] = [];
  const models = new Map<string, unknown>();

  const respond = (model: string, op: string, args: any): unknown => {
    const where = args?.where;
    const row = fixture(model, mode, overrides);
    const hit = mode !== 'missing' && matches(where, mode);
    switch (op) {
      case 'findFirst':
      case 'findUnique':
      case 'findFirstOrThrow':
      case 'findUniqueOrThrow':
        if (where && 'intent_id' in where) return null;
        return hit ? row : null;
      case 'findMany':
        return hit ? [row] : [];
      case 'count':
        return hit ? 1 : 0;
      case 'aggregate':
        return { _sum: { capacity: hit ? 4 : 0 }, _count: hit ? 1 : 0 };
      case 'groupBy':
        return [];
      case 'create':
        return { ...row, ...(args?.data ?? {}), id: `${model}-new` };
      case 'createMany':
        return { count: Array.isArray(args?.data) ? args.data.length : 1 };
      case 'updateMany':
      case 'deleteMany':
        return { count: hit ? 1 : 0 };
      case 'update':
      case 'upsert':
        return { ...row, ...(args?.data ?? args?.update ?? {}) };
      case 'delete':
        return row;
      default:
        return null;
    }
  };

  const rawRespond = (sql: string, values: unknown[]): unknown => {
    if (mode === 'missing') return [];
    const { tenant, org } = rowScope(mode);
    const strings = values.filter((v): v is string => typeof v === 'string');
    const tenantOk = strings.every((v) => v !== TENANT || tenant === TENANT);
    const scopedToA = strings.includes(SCHOOL_A);
    if (!tenantOk || (scopedToA && org !== SCHOOL_A) || tenant !== TENANT) {
      return [];
    }
    return [{ id: strings[0] ?? 'row', organization_id: org }];
  };

  const recordRaw = (op: string, first: any, rest: unknown[]) => {
    let sql: string;
    let values: unknown[];
    if (Array.isArray(first) && 'raw' in (first as object)) {
      sql = (first as unknown as string[]).join('?');
      values = rest;
    } else {
      sql = (first?.strings ?? []).join('?');
      values = first?.values ?? [];
    }
    raw.push({ op, sql, values });
    return op.startsWith('$query') ? rawRespond(sql, values) : 1;
  };

  const client: any = new Proxy(
    {},
    {
      get(_target, prop: string | symbol) {
        if (typeof prop !== 'string' || prop === 'then') return undefined;
        if (prop === '$transaction') {
          return async (arg: any) =>
            Array.isArray(arg) ? Promise.all(arg) : arg(client);
        }
        if (prop.startsWith('$queryRaw') || prop.startsWith('$executeRaw')) {
          return async (first: any, ...rest: unknown[]) =>
            recordRaw(prop, first, rest);
        }
        if (!models.has(prop)) {
          models.set(
            prop,
            new Proxy(
              {},
              {
                get(_m, op: string | symbol) {
                  if (typeof op !== 'string' || op === 'then') return undefined;
                  return jest.fn(async (args: any) => {
                    calls.push({ model: prop, op, args });
                    return respond(prop, op, args);
                  });
                },
              },
            ),
          );
        }
        return models.get(prop);
      },
    },
  );
  return { prisma: client, calls, raw };
}

type Run = (prisma: any) => Promise<unknown>;

interface Operation {
  name: string;
  run: Run;
  /** Fixture overrides that let the home path reach its writes. */
  overrides?: Record<string, any>;
  /** At least one of these models must be read or written. */
  touches: string[];
}

const at = '2026-03-02T08:00:00.000Z';

const OPERATIONS: Operation[] = [
  {
    name: 'placement (allocate bed)',
    touches: ['students', 'bed_allocations', 'dormitory_rooms'],
    run: (p) =>
      allocateBedAtomic(
        p,
        {
          studentId: LEARNER,
          roomId: ROOM,
          bedNumber: 'B1',
          startDate: new Date('2026-03-01'),
          tenantId: TENANT,
          organizationScope: SCHOOL_A_SCOPE,
          placementReason: 'term start',
          intentId: INTENT,
          actorId: ACTOR,
        },
        { id: 'year-1' },
      ),
  },
  {
    name: 'placement end',
    touches: ['bed_allocations'],
    run: (p) =>
      new BoardingAllocationsService(p).endBedAllocation(
        'bed_allocations-row',
        TENANT,
        new Date('2026-03-05'),
        SCHOOL_A_SCOPE,
      ),
  },
  {
    name: 'placement list',
    touches: ['boarding_placement_assignments', 'bed_allocations'],
    run: (p) =>
      listBoardingPlacements(p, TENANT, ACTOR, {} as never, SCHOOL_A_SCOPE),
  },
  {
    name: 'occupancy observation',
    touches: ['students', 'boarding_occupancy_observations'],
    run: (p) =>
      recordOccupancy(p, TENANT, SCHOOL_A_SCOPE, ACTOR, {
        learner_id: LEARNER,
        location: 'Hall A',
        physical_state: 'PRESENT',
        observed_at: at,
        intent_id: INTENT,
      } as never),
  },
  {
    name: 'occupancy list',
    touches: ['dormitories', 'bed_allocations'],
    run: (p) =>
      listDormitoryOccupancy(p, TENANT, DORM, {} as never, SCHOOL_A_SCOPE),
  },
  {
    name: 'roll call open',
    touches: ['dormitories', 'boarding_roll_calls'],
    run: (p) =>
      openRollCall(p, TENANT, SCHOOL_A_SCOPE, ACTOR, {
        dormitory_id: DORM,
        roll_date: '2026-03-01',
      } as never),
  },
  {
    name: 'roll call submit',
    touches: ['boarding_roll_calls'],
    run: (p) =>
      submitRollCall(p, TENANT, SCHOOL_A_SCOPE, ACTOR, ROLL, {
        base_version: 1,
        entries: [{ learner_id: LEARNER, status: 'PRESENT' }],
        intent_id: INTENT,
      } as never),
  },
  {
    name: 'roll call read',
    touches: ['boarding_roll_calls'],
    run: (p) => getRollCall(p, TENANT, SCHOOL_A_SCOPE, ROLL, {}),
  },
  {
    name: 'hostel_attendance raw SQL',
    touches: [],
    run: (p) => listWardenAttendance(p, TENANT, 50, SCHOOL_A_SCOPE),
  },
  {
    name: 'warden stats raw SQL',
    touches: [],
    run: (p) => getWardenStats(p, TENANT, SCHOOL_A_SCOPE),
  },
  {
    name: 'warden houses raw SQL',
    touches: [],
    run: (p) => listWardenHouses(p, TENANT, SCHOOL_A_SCOPE),
  },
  {
    name: 'leave approve',
    touches: ['exeat_requests'],
    overrides: { exeat_requests: { status: 'pending' } },
    run: (p) =>
      approveExeatWithCustodyCheck(p, LEAVE, TENANT, ACTOR, SCHOOL_A_SCOPE, {
        intentId: INTENT,
        custodySnapshotRef: null,
      }),
  },
  {
    name: 'leave reject',
    touches: ['exeat_requests'],
    overrides: { exeat_requests: { status: 'pending' } },
    run: (p) =>
      rejectExeatWithHistory(
        p,
        LEAVE,
        TENANT,
        ACTOR,
        'not now',
        SCHOOL_A_SCOPE,
        { intentId: INTENT, custodySnapshotRef: null },
      ),
  },
  {
    name: 'leave custody review',
    touches: ['exeat_requests'],
    overrides: { exeat_requests: { status: 'pending' } },
    run: (p) =>
      recordCustodyReview(p, LEAVE, TENANT, 'reviewed', SCHOOL_A_SCOPE),
  },
  {
    name: 'leave appeal',
    touches: ['exeat_requests'],
    overrides: { exeat_requests: { status: 'rejected' } },
    run: (p) =>
      reopenLeaveForReview(
        p,
        {
          id: LEAVE,
          tenantId: TENANT,
          actorId: ACTOR,
          kind: 'APPEAL',
          reason: 'new facts',
          baseVersion: 1,
          intentId: INTENT,
        },
        SCHOOL_A_SCOPE,
      ),
  },
  {
    name: 'leave correction',
    touches: ['exeat_requests'],
    overrides: { exeat_requests: { status: 'approved' } },
    run: (p) =>
      reopenLeaveForReview(
        p,
        {
          id: LEAVE,
          tenantId: TENANT,
          actorId: ACTOR,
          kind: 'CORRECTION',
          reason: 'wrong record',
          baseVersion: 1,
          intentId: INTENT,
        },
        SCHOOL_A_SCOPE,
      ),
  },
  {
    name: 'departure',
    touches: ['exeat_requests'],
    run: (p) =>
      recordDeparture(
        p,
        LEAVE,
        TENANT,
        ACTOR,
        {
          intent_id: INTENT,
          departed_at: at,
          recipient_name: 'Recipient',
          recipient_relationship: 'mother',
        },
        SCHOOL_A_SCOPE,
      ),
  },
  {
    name: 'handover',
    touches: ['exeat_requests'],
    overrides: { exeat_requests: { status: 'departed' } },
    run: (p) =>
      recordHandover(
        p,
        LEAVE,
        TENANT,
        ACTOR,
        {
          intent_id: INTENT,
          leave_id: LEAVE,
          recipient_authorization_id: AUTH,
          handed_over_at: at,
          evidence_ref: 'gate-book-12',
        } as never,
        SCHOOL_A_SCOPE,
      ),
  },
  {
    name: 'recipient authorization',
    touches: ['students'],
    run: (p) =>
      createRecipientAuthorization(
        p,
        TENANT,
        ACTOR,
        {
          intent_id: INTENT,
          student_id: LEARNER,
          recipient_name: 'Recipient',
          recipient_relationship: 'mother',
        } as never,
        SCHOOL_A_SCOPE,
      ),
  },
  {
    name: 'recipient dispute',
    touches: [
      'boarding_recipient_authorizations',
      'boarding_handover_disputes',
    ],
    run: (p) =>
      disputeRecipientAuthorization(
        p,
        AUTH,
        TENANT,
        ACTOR,
        { intent_id: INTENT, reason: 'disputed' } as never,
        SCHOOL_A_SCOPE,
      ),
  },
  {
    name: 'return',
    touches: ['exeat_requests'],
    overrides: { exeat_requests: { status: 'departed' } },
    run: (p) =>
      recordExeatReturnTransition(
        p,
        LEAVE,
        TENANT,
        ACTOR,
        { intent_id: INTENT, arrived_at: at },
        SCHOOL_A_SCOPE,
      ),
  },
  {
    name: 'return discrepancy list',
    touches: ['boarding_return_discrepancies'],
    run: (p) => listOpenReturnDiscrepancies(p, TENANT, 50, SCHOOL_A_SCOPE),
  },
  {
    name: 'return discrepancy resolve',
    touches: ['boarding_return_discrepancies'],
    run: (p) =>
      resolveReturnDiscrepancy(
        p,
        'boarding_return_discrepancies-row',
        TENANT,
        ACTOR,
        'resolved',
        SCHOOL_A_SCOPE,
      ),
  },
  {
    name: 'reconciliation items',
    touches: ['boarding_placement_assignments', 'boarding_welfare_assignments'],
    run: (p) =>
      listReconciliationItems(p, TENANT, ACTOR, {} as never, SCHOOL_A_SCOPE),
  },
  {
    name: 'reconciliation resolve',
    touches: ['boarding_placement_assignments', 'boarding_welfare_assignments'],
    run: (p) =>
      resolveReconciliationItem(
        p,
        TENANT,
        ACTOR,
        ITEM,
        {
          intent_id: INTENT,
          resolution: 'CONFIRMED_PRESENT',
          reason: 'seen at roll',
          base_version: 1,
        } as never,
        SCHOOL_A_SCOPE,
      ),
  },
  {
    name: 'welfare event record',
    touches: ['students'],
    run: (p) =>
      recordWelfareEvent(
        p,
        TENANT,
        ACTOR,
        {
          intent_id: INTENT,
          learner_id: LEARNER,
          category: 'WELFARE_SUPPORT',
          detail: 'support given',
        } as never,
        SCHOOL_A_SCOPE,
      ),
  },
  {
    name: 'welfare event list',
    touches: ['students'],
    run: (p) =>
      listWelfareEvents(
        p,
        TENANT,
        ACTOR,
        { learner_id: LEARNER } as never,
        SCHOOL_A_SCOPE,
      ),
  },
  {
    name: 'dormitory dashboard',
    touches: ['dormitories'],
    run: (p) => getDormitoryDashboard(p, TENANT, DORM, SCHOOL_A_SCOPE),
  },
  {
    name: 'boarding stats',
    touches: ['dormitories'],
    run: (p) =>
      new BoardingStatsService(p).getBoardingStats(TENANT, SCHOOL_A_SCOPE),
  },
];

async function settle(run: Run, prisma: any) {
  try {
    return { ok: true as const, value: await run(prisma) };
  } catch (error) {
    return { ok: false as const, error };
  }
}

function describeError(error: unknown) {
  const e = error as {
    constructor?: { name?: string };
    getStatus?: () => number;
    message?: string;
  };
  return {
    type: e?.constructor?.name,
    status: typeof e?.getStatus === 'function' ? e.getStatus() : undefined,
    message: e?.message,
  };
}

function isLockStatement(sql: string): boolean {
  return /FOR UPDATE|pg_advisory/i.test(sql);
}

describe('FR-011 tenant and leaf-school predicate proof', () => {
  describe.each(OPERATIONS.map((op) => [op.name, op] as const))(
    '%s',
    (_name, operation) => {
      it('every Prisma where/data carries the caller tenant_id and the leaf organization_id', async () => {
        const { prisma, calls, raw } = recordingPrisma(
          'home',
          operation.overrides,
        );
        await settle(operation.run, prisma);

        expect(calls.length + raw.length).toBeGreaterThan(0);
        if (operation.touches.length > 0) {
          expect(
            calls.some((call) => operation.touches.includes(call.model)),
          ).toBe(true);
        }

        for (const call of calls) {
          const label = `${call.model}.${call.op}`;
          const scoped = call.args?.where ?? call.args?.data ?? call.args;
          expect({ label, tenant: carriesTenant(call.args) }).toEqual({
            label,
            tenant: true,
          });
          const isWrite = WRITE_OPS.has(call.op);
          const exempt =
            TENANT_ONLY_MODELS.has(call.model) ||
            (isWrite &&
              call.op !== 'updateMany' &&
              NO_ORG_COLUMN_MODELS.has(call.model));
          if (!exempt) {
            expect({ label, leaf: carriesLeaf(call.args) }).toEqual({
              label,
              leaf: true,
            });
          }
          const serialized = JSON.stringify(scoped ?? {});
          expect(serialized).not.toContain(TENANT_B);
          expect(serialized).not.toContain(SCHOOL_B);
        }

        for (const statement of raw) {
          const strings = statement.values.filter(
            (v): v is string => typeof v === 'string',
          );
          expect(strings.some((v) => v.includes(TENANT))).toBe(true);
          if (!isLockStatement(statement.sql)) {
            expect({
              sql: statement.sql,
              leaf: strings.includes(SCHOOL_A),
            }).toEqual({
              sql: statement.sql,
              leaf: true,
            });
          }
          expect(strings).not.toContain(SCHOOL_B);
          expect(strings).not.toContain(TENANT_B);
        }
      });

      it.each(['foreign-tenant', 'sibling-leaf'] as const)(
        'a %s resource is refused like a missing one, with no write',
        async (mode) => {
          const missing = recordingPrisma('missing', operation.overrides);
          const foreign = recordingPrisma(mode, operation.overrides);
          const missingOutcome = await settle(operation.run, missing.prisma);
          const foreignOutcome = await settle(operation.run, foreign.prisma);

          // No observable difference: same success/failure and same error.
          expect(foreignOutcome.ok).toBe(missingOutcome.ok);
          if (!foreignOutcome.ok && !missingOutcome.ok) {
            expect(describeError(foreignOutcome.error)).toEqual(
              describeError(missingOutcome.error),
            );
          } else if (foreignOutcome.ok && missingOutcome.ok) {
            // Lists and counts: the foreign row is never returned or counted.
            expect(JSON.stringify(foreignOutcome.value ?? null)).toEqual(
              JSON.stringify(missingOutcome.value ?? null),
            );
          }

          // No business write reached the database for the foreign resource.
          const writes = foreign.calls.filter(
            (call) => WRITE_OPS.has(call.op) && call.model !== 'audit_logs',
          );
          const missingWrites = missing.calls.filter(
            (call) => WRITE_OPS.has(call.op) && call.model !== 'audit_logs',
          );
          expect(writes.map((c) => `${c.model}.${c.op}`)).toEqual(
            missingWrites.map((c) => `${c.model}.${c.op}`),
          );
          for (const write of writes) {
            const body = JSON.stringify(write.args ?? {});
            expect(body).not.toContain(SCHOOL_B);
            expect(body).not.toContain(TENANT_B);
          }
          const rawWrites = foreign.raw.filter(
            (statement) =>
              statement.op.startsWith('$executeRaw') &&
              !isLockStatement(statement.sql),
          );
          expect(rawWrites).toEqual([]);
        },
      );
    },
  );
});
