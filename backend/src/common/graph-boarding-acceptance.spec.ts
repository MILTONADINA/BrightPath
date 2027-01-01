import { HttpException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { BoardingAllocationsService } from '../boarding/boarding-allocations.service';
import { createExeatRequest } from '../boarding/boarding-exeat-create.helper';
import {
  approveExeatWithCustodyCheck,
  recordCustodyReview,
  rejectExeatWithHistory,
} from '../boarding/boarding-exeat-review.helper';
import { reopenLeaveForReview } from '../boarding/boarding-leave-appeal.helper';
import { computeLeaveCustodyFingerprint } from '../boarding/boarding-custody-fingerprint.helper';
import { recordDeparture } from '../boarding/boarding-exeat-departure.helper';
import { recordHandover } from '../boarding/boarding-handover.helper';
import { createRecipientAuthorization } from '../boarding/boarding-recipient-authorization.helper';
import { disputeRecipientAuthorization } from '../boarding/boarding-recipient-dispute.helper';
import { recordExeatReturnTransition } from '../boarding/boarding-exeat-return.helper';
import { listOpenReturnDiscrepancies } from '../boarding/boarding-return-discrepancy.helper';
import {
  projectOccupancy,
  recordOccupancy,
} from '../boarding/boarding-occupancy.helper';
import { listReconciliationItems } from '../boarding/boarding-reconciliation-items.helper';
import {
  getRollCall,
  openRollCall,
  submitRollCall,
} from '../boarding/boarding-roll-call.helper';
import { ROLL_CALL_STATUSES } from '../boarding/dto/boarding-roll-call.dto';
import {
  DORMITORY_DASHBOARD_NOTICE,
  getDormitoryDashboard,
} from '../boarding/boarding-dormitory-dashboard.helper';
import {
  listWelfareEvents,
  recordWelfareEvent,
} from '../boarding/boarding-welfare-event.helper';
import { PHYSICAL_STATE } from '../boarding/boarding-physical-state.helper';

/**
 * BPA-BOARDING D5 acceptance (features/feature-06-boarding.md, graph task
 * PRODUCT-D5-BPA-BOARDING). Each case runs one whole Gherkin scenario across
 * the real boarding helpers and services. The in-memory Prisma fake below
 * applies Prisma-style `where` (scalar operators and relation filters),
 * `select`/`include`, `orderBy`, `distinct` and cursor paging to plain rows,
 * and rolls a `$transaction` back when its callback throws, so the
 * production predicates and transaction boundaries decide every outcome.
 * Capabilities come only from explicit grant rows; no role label is read.
 */

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

/** Relation name -> foreign key on the row that holds the relation. */
const RELATION_FK: Record<string, string> = {
  students: 'student_id',
  dormitories: 'dormitory_id',
  dormitory_rooms: 'dormitory_room_id',
};

const TABLE_DEFAULTS: Record<string, () => Row> = {
  exeat_requests: () => ({
    status: 'pending',
    approved_at: null,
    approved_by: null,
    sign_out_time: null,
    sign_out_by: null,
    sign_in_time: null,
    sign_in_by: null,
    policy_version: null,
    return_intent_id: null,
    return_intent_digest: null,
    rejection_reason: null,
  }),
  boarding_return_discrepancies: () => ({ status: 'open' }),
  boarding_welfare_events: () => ({
    escalation_status: 'NOT_ESCALATED',
    grants_authority: false,
  }),
  boarding_roll_call_submissions: () => ({ submitted_at: new Date() }),
  boarding_roll_call_entries: () => ({ marked_by: null, marked_at: null }),
  bed_allocations: () => ({ deallocation_date: null }),
};

function scalar(value: unknown): unknown {
  return value instanceof Date ? value.getTime() : value;
}

function same(a: unknown, b: unknown): boolean {
  return scalar(a) === scalar(b);
}

function isPlainObject(value: unknown): value is Row {
  return (
    value !== null &&
    typeof value === 'object' &&
    !(value instanceof Date) &&
    !Array.isArray(value)
  );
}

class MemoryDb {
  tables: Record<string, Row[]> = {};
  private seq = 0;

  rows(table: string): Row[] {
    if (!this.tables[table]) this.tables[table] = [];
    return this.tables[table];
  }

  seed(table: string, rows: Row[]) {
    this.rows(table).push(
      ...rows.map((row) => ({ created_at: this.clock(), ...row })),
    );
  }

  private clock() {
    this.seq += 1;
    return new Date(Date.UTC(2026, 0, 1) + this.seq * 1000);
  }

  private related(table: string, row: Row, relation: string): Row | null {
    const fk = RELATION_FK[relation];
    if (!fk) throw new Error(`fake: unknown relation ${table}.${relation}`);
    return this.rows(relation).find((r) => r.id === row[fk]) ?? null;
  }

  private condition(value: unknown, cond: unknown): boolean {
    if (cond === null) return value === null || value === undefined;
    if (!isPlainObject(cond)) return same(value, cond);
    return Object.entries(cond).every(([op, arg]) => {
      switch (op) {
        case 'in':
          return (arg as unknown[]).some((a) => same(value, a));
        case 'notIn':
          return !(arg as unknown[]).some((a) => same(value, a));
        case 'lt':
          return (
            value != null && (scalar(value) as number) < (scalar(arg) as number)
          );
        case 'lte':
          return (
            value != null &&
            (scalar(value) as number) <= (scalar(arg) as number)
          );
        case 'gt':
          return (
            value != null && (scalar(value) as number) > (scalar(arg) as number)
          );
        case 'gte':
          return (
            value != null &&
            (scalar(value) as number) >= (scalar(arg) as number)
          );
        case 'equals':
          return same(value, arg);
        case 'not':
          return !this.condition(value, arg);
        default:
          throw new Error(`fake: unsupported operator ${op}`);
      }
    });
  }

  matches(table: string, row: Row, where?: Where): boolean {
    if (!where) return true;
    return Object.entries(where).every(([key, cond]) => {
      if (cond === undefined) return true;
      if (key === 'AND') {
        return (cond as Where[]).every((w) => this.matches(table, row, w));
      }
      if (key === 'OR') {
        return (cond as Where[]).some((w) => this.matches(table, row, w));
      }
      if (isPlainObject(cond) && 'some' in cond && !(key in row)) {
        const fk = RELATION_FK[table];
        return this.rows(key).some(
          (r) => r[fk] === row.id && this.matches(key, r, cond.some as Where),
        );
      }
      // `endings` of an assignment row, by the assignment they end.
      if (isPlainObject(cond) && 'none' in cond && !(key in row)) {
        const child = `${table.slice(0, -1)}_${key}`;
        return !this.rows(child).some(
          (r) =>
            r.assignment_id === row.id &&
            this.matches(child, r, cond.none as Where),
        );
      }
      if (key in RELATION_FK && isPlainObject(cond) && !(key in row)) {
        const target = this.related(table, row, key);
        return target !== null && this.matches(key, target, cond);
      }
      return this.condition(row[key], cond);
    });
  }

  project(table: string, row: Row, select?: Row, include?: Row): Row {
    const out: Row = select ? {} : { ...row };
    if (select) {
      for (const [key, spec] of Object.entries(select)) {
        if (spec === true) out[key] = row[key];
        else if (isPlainObject(spec)) {
          const target = this.related(table, row, key);
          out[key] = target
            ? this.project(key, target, spec.select as Row | undefined)
            : null;
        }
      }
    }
    for (const [key, spec] of Object.entries(include ?? {})) {
      const target = this.related(table, row, key);
      out[key] = target
        ? this.project(
            key,
            target,
            isPlainObject(spec) ? (spec.select as Row | undefined) : undefined,
          )
        : null;
    }
    return out;
  }

  private sorted(rows: Row[], orderBy?: unknown): Row[] {
    if (!orderBy) return rows;
    const keys = (Array.isArray(orderBy) ? orderBy : [orderBy]).flatMap(
      (o: Row) =>
        Object.entries(o).filter(
          (entry): entry is [string, string] => typeof entry[1] === 'string',
        ),
    );
    return [...rows].sort((a, b) => {
      for (const [key, dir] of keys) {
        const x = scalar(a[key]) as number | string;
        const y = scalar(b[key]) as number | string;
        if (x === y) continue;
        const less = x < y ? -1 : 1;
        return dir === 'desc' ? -less : less;
      }
      return 0;
    });
  }

  findMany(table: string, args: Row = {}): Row[] {
    let list = this.sorted(
      this.rows(table).filter((r) =>
        this.matches(table, r, args.where as Where),
      ),
      args.orderBy,
    );
    if (args.cursor) {
      const idx = list.findIndex((r) => r.id === (args.cursor as Row).id);
      list = idx < 0 ? [] : list.slice(idx);
    }
    if (typeof args.skip === 'number') list = list.slice(args.skip);
    if (Array.isArray(args.distinct)) {
      const seen = new Set<string>();
      list = list.filter((r) => {
        const key = JSON.stringify(
          (args.distinct as string[]).map((k) => r[k]),
        );
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }
    if (typeof args.take === 'number') list = list.slice(0, args.take);
    return list.map((r) =>
      this.project(table, r, args.select as Row, args.include as Row),
    );
  }

  create(table: string, data: Row, select?: Row): Row {
    this.seq += 1;
    const row: Row = {
      id: `${table}-${this.seq}`,
      created_at: this.clock(),
      ...(TABLE_DEFAULTS[table]?.() ?? {}),
      ...data,
    };
    if (table === 'boarding_occupancy_observations') {
      const clash = this.rows(table).some(
        (r) => r.tenant_id === row.tenant_id && r.intent_id === row.intent_id,
      );
      if (clash) {
        throw new Prisma.PrismaClientKnownRequestError('dup', {
          code: 'P2002',
          clientVersion: 'test',
          meta: { target: ['tenant_id', 'intent_id'] },
        });
      }
    }
    this.rows(table).push(row);
    return this.project(table, row, select);
  }

  updateMany(table: string, where: Where, data: Row): number {
    const hits = this.rows(table).filter((r) => this.matches(table, r, where));
    for (const row of hits) {
      for (const [key, value] of Object.entries(data)) {
        if (isPlainObject(value) && 'increment' in value) {
          row[key] = (row[key] as number) + (value.increment as number);
        } else row[key] = value;
      }
    }
    return hits.length;
  }

  delegate(table: string) {
    return {
      findMany: jest.fn(async (args: Row = {}) => this.findMany(table, args)),
      findFirst: jest.fn(
        async (args: Row = {}) =>
          this.findMany(table, { ...args, take: 1 })[0] ?? null,
      ),
      findUnique: jest.fn(
        async (args: Row = {}) =>
          this.findMany(table, { ...args, take: 1 })[0] ?? null,
      ),
      count: jest.fn(
        async (args: Row = {}) =>
          this.rows(table).filter((r) =>
            this.matches(table, r, args.where as Where),
          ).length,
      ),
      create: jest.fn(async (args: { data: Row; select?: Row }) =>
        this.create(table, args.data, args.select),
      ),
      createMany: jest.fn(async (args: { data: Row[] }) => {
        args.data.forEach((d) => this.create(table, d));
        return { count: args.data.length };
      }),
      updateMany: jest.fn(async (args: { where: Where; data: Row }) => ({
        count: this.updateMany(table, args.where, args.data),
      })),
    };
  }

  private queryRaw(query: { strings: string[]; values: unknown[] }) {
    const text = query.strings.join('?');
    const values = query.values;
    if (/AND FALSE/.test(text)) return [];
    const orgs = values.slice(2);
    const inScope = (org: unknown) => orgs.length === 0 || orgs.includes(org);
    // The lock an allocation's end takes on its dormitory.
    if (/FOR UPDATE OF d$/m.test(text) && /bed_allocations/.test(text)) {
      const bed = this.rows('bed_allocations').find(
        (b) => b.id === values[0] && b.tenant_id === values[1],
      );
      const dorm = this.rows('dormitories').find(
        (d) => d.id === bed?.dormitory_id && d.tenant_id === values[2],
      );
      const within = values.slice(3);
      return dorm &&
        (within.length === 0 || within.includes(dorm.organization_id))
        ? [
            {
              dormitory_id: dorm.id,
              organization_id: dorm.organization_id,
            },
          ]
        : [];
    }
    if (/dormitory_rooms/.test(text)) {
      const room = this.rows('dormitory_rooms').find((r) => r.id === values[0]);
      const dorm = room
        ? this.rows('dormitories').find(
            (d) => d.id === room.dormitory_id && d.tenant_id === values[1],
          )
        : undefined;
      return room && dorm && inScope(dorm.organization_id)
        ? [
            {
              id: room.id,
              dormitory_id: dorm.id,
              organization_id: dorm.organization_id,
            },
          ]
        : [];
    }
    // No guardian hold exists for the learners of this world.
    if (/guardian_link_cases/.test(text)) return [];
    if (/bp_guardian_barred/.test(text)) return [{ guardian_hold: false }];
    if (/academic_years/.test(text)) {
      return this.rows('academic_years')
        .filter(
          (y) =>
            y.id === values[0] && y.tenant_id === values[1] && y.is_current,
        )
        .map((y) => ({ id: y.id }));
    }
    if (/students/.test(text)) {
      return this.rows('students')
        .filter(
          (s) =>
            s.id === values[0] &&
            s.tenant_id === values[1] &&
            s.deleted_at == null &&
            inScope(s.organization_id),
        )
        .map((s) => ({ id: s.id }));
    }
    throw new Error(`fake: unsupported raw query ${text}`);
  }

  client(): PrismaService {
    const delegates: Record<string, ReturnType<MemoryDb['delegate']>> = {};
    const target: Row = {
      $queryRaw: jest.fn(async (q: { strings: string[]; values: unknown[] }) =>
        this.queryRaw(q),
      ),
      $executeRaw: jest.fn(async () => 1),
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => {
        const snapshot = Object.fromEntries(
          Object.entries(this.tables).map(([k, rows]) => [
            k,
            rows.map((r) => ({ ...r })),
          ]),
        );
        try {
          return await fn(proxy);
        } catch (error) {
          this.tables = snapshot;
          throw error;
        }
      }),
    };
    const proxy: unknown = new Proxy(target, {
      get: (obj, prop: string) => {
        if (prop in obj) return obj[prop];
        if (prop === 'then' || typeof prop !== 'string') return undefined;
        delegates[prop] ??= this.delegate(prop);
        return delegates[prop];
      },
    });
    return proxy as PrismaService;
  }
}

const TENANT = 'tenant-bpa-boarding';
const SCHOOL = 'school-a';
const OTHER_SCHOOL = 'school-b';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };
const OUT_OF_SCOPE = { tenantWide: false, organizationIds: [OTHER_SCHOOL] };
const DORM = 'dorm-hall-a';
const ROOM = 'room-a1';
const YEAR = 'year-2026';
const LEARNER = 'learner-1';
const LEARNER_2 = 'learner-2';
const HOUSE_LEADER = 'house-leader-1';
const HOUSE_PARENT = 'house-parent-1';
const GATE = 'gate-1';
const MATRON = 'matron-1';
const APPROVER = 'approver-1';
const APPROVER_2 = 'approver-2';
const REVIEWER = 'reviewer-1';
const TEACHER = 'teacher-1';
const RECIPIENT_USER = 'recipient-user-1';
const WELFARE_DETAIL = 'SENTINEL-WELFARE asthma and grief counselling';
const LEAVE_START = new Date('2026-03-20T08:00:00.000Z');
const LEAVE_END = new Date('2026-03-22T18:00:00.000Z');

function seedSchool(db: MemoryDb) {
  db.seed('students', [
    {
      id: LEARNER,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      deleted_at: null,
      gender: null,
    },
    {
      id: LEARNER_2,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      deleted_at: null,
      gender: null,
    },
  ]);
  db.seed('dormitories', [
    {
      id: DORM,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      name: 'Hall A',
      capacity: 4,
      gender_restriction: null,
    },
  ]);
  db.seed('dormitory_rooms', [
    {
      id: ROOM,
      tenant_id: TENANT,
      dormitory_id: DORM,
      capacity: 2,
      is_active: true,
    },
  ]);
  db.seed('academic_years', [
    { id: YEAR, tenant_id: TENANT, is_current: true },
  ]);
  db.seed('boarding_placement_policy_versions', [
    {
      id: 'placement-policy-1',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      version: 1,
      inclusive_placement_review: true,
      safeguarding_review_required: true,
    },
  ]);
  db.seed('boarding_leave_policy_versions', [
    {
      id: 'leave-policy-1',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      version: 1,
    },
  ]);
  db.seed('boarding_placement_assignments', [
    {
      id: 'grant-place',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      dormitory_id: DORM,
      staff_user_id: HOUSE_LEADER,
      capability: 'BOARDING_PLACE',
      revoked_at: null,
      granted_at: new Date('2026-01-01T00:00:00Z'),
    },
    {
      id: 'grant-occupancy',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      dormitory_id: DORM,
      staff_user_id: HOUSE_PARENT,
      capability: 'BOARDING_OCCUPANCY',
      revoked_at: null,
      granted_at: new Date('2026-01-01T00:00:00Z'),
    },
  ]);
  db.seed(
    'boarding_welfare_assignments',
    ['WELFARE_READ', 'WELFARE_WRITE'].map((capability) => ({
      id: `grant-${capability}`,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      dormitory_id: DORM,
      staff_user_id: MATRON,
      capability,
      revoked_at: null,
      granted_at: new Date('2026-01-01T00:00:00Z'),
    })),
  );
  db.seed('student_guardians', [
    {
      id: 'link-1',
      tenant_id: TENANT,
      student_id: LEARNER,
      guardian_id: 'guardian-1',
      relationship: 'mother',
      can_pickup: true,
      custody_rights: 'full',
    },
  ]);
}

function seedPlacement(db: MemoryDb, studentId: string, bed: string) {
  db.seed('bed_allocations', [
    {
      id: `placement-${studentId}`,
      tenant_id: TENANT,
      student_id: studentId,
      dormitory_id: DORM,
      dormitory_room_id: ROOM,
      academic_year_id: YEAR,
      bed_number: bed,
      status: 'occupied',
      allocation_date: new Date('2026-01-10T00:00:00Z'),
      deallocation_date: null,
    },
  ]);
}

function boardingSchool() {
  const db = new MemoryDb();
  seedSchool(db);
  return { db, prisma: db.client() };
}

async function fileLeave(prisma: PrismaService, studentId = LEARNER) {
  return createExeatRequest(
    prisma,
    {
      tenant_id: TENANT,
      student_id: studentId,
      leave_start: LEAVE_START,
      leave_end: LEAVE_END,
      reason: 'Mother asked by text message to collect at 8am',
    } as Prisma.exeat_requestsUncheckedCreateInput,
    undefined,
    undefined,
    SCOPE,
  );
}

async function approvedLeave(prisma: PrismaService, studentId = LEARNER) {
  const leave = await fileLeave(prisma, studentId);
  await recordCustodyReview(
    prisma,
    leave.id,
    TENANT,
    'Custody links checked with the guardian record',
    SCOPE,
  );
  const custody = await currentCustody(prisma, studentId);
  await approveExeatWithCustodyCheck(
    prisma,
    leave.id,
    TENANT,
    APPROVER,
    SCOPE,
    {
      intentId: `approve-${leave.id}`,
      custodySnapshotRef: custody,
    },
  );
  return leave.id;
}

function currentCustody(prisma: PrismaService, studentId = LEARNER) {
  return computeLeaveCustodyFingerprint(
    prisma as unknown as Prisma.TransactionClient,
    TENANT,
    studentId,
    SCOPE,
  );
}

function after(base: Date, minutes: number): string {
  return new Date(base.getTime() + minutes * 60_000).toISOString();
}

async function refusal(promise: Promise<unknown>) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(HttpException);
  const http = error as HttpException;
  const body = http.getResponse();
  return {
    status: http.getStatus(),
    code: typeof body === 'object' ? (body as Row).code : undefined,
  };
}

const PROTECTED_TEXT =
  /SENTINEL|welfare|health|clinical|counsel|diagnos|medicat|guardian|contact|phone|misconduct|conduct/i;

describe('BPA-BOARDING D5', () => {
  it('BP-BOARDING-CUSTODY-AC-001: Boarding custody control: approve leave without marking departure/return', async () => {
    const { db, prisma } = boardingSchool();
    seedPlacement(db, LEARNER, '1');
    db.seed('boarding_welfare_events', [
      {
        id: 'welfare-1',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        student_id: LEARNER,
        intent_id: 'welfare-intent-1',
        category: 'HEALTH_SUPPORT',
        detail: WELFARE_DETAIL,
        escalation_status: 'NOT_ESCALATED',
        grants_authority: false,
        recorded_by: MATRON,
      },
    ]);

    // When leave is approved...
    const leaveId = await approvedLeave(prisma);
    const leave = db.rows('exeat_requests')[0];
    // Then approving leave marks neither departure nor return.
    expect(leave).toMatchObject({
      status: 'approved',
      approved_by: APPROVER,
      sign_out_time: null,
      sign_out_by: null,
      sign_in_time: null,
      sign_in_by: null,
    });
    expect(db.rows('boarding_departures')).toHaveLength(0);
    expect(db.rows('boarding_handovers')).toHaveLength(0);
    expect(db.rows('boarding_occupancy_observations')).toHaveLength(0);
    const beforeDeparture = await projectOccupancy(
      prisma,
      TENANT,
      [LEARNER],
      SCOPE,
    );
    expect(beforeDeparture.get(LEARNER)?.state).toBe(
      PHYSICAL_STATE.NOT_RECORDED,
    );

    const approvedAt = leave.approved_at as Date;
    await recordDeparture(
      prisma,
      leaveId,
      TENANT,
      HOUSE_PARENT,
      {
        intent_id: 'depart-1',
        departed_at: after(approvedAt, 5),
        recipient_name: 'Mary Adina',
        recipient_relationship: 'mother',
      },
      SCOPE,
    );

    // And handover rechecks the authorized recipient now.
    const auth = await createRecipientAuthorization(
      prisma,
      TENANT,
      HOUSE_LEADER,
      {
        intent_id: 'auth-intent-1',
        student_id: LEARNER,
        recipient_name: 'Mary Adina',
        recipient_relationship: 'mother',
        recipient_user_id: RECIPIENT_USER,
      },
      SCOPE,
    );
    await disputeRecipientAuthorization(
      prisma,
      auth.id,
      TENANT,
      HOUSE_LEADER,
      { intent_id: 'dispute-intent-1', reason: 'Court order reported at gate' },
      SCOPE,
    );
    const handover = {
      intent_id: 'handover-1',
      leave_id: leaveId,
      recipient_authorization_id: auth.id,
      handed_over_at: after(approvedAt, 10),
      evidence_ref: 'gate-log-1',
    };
    expect(
      await refusal(
        recordHandover(prisma, leaveId, TENANT, GATE, handover, SCOPE),
      ),
    ).toEqual({ status: 409, code: 'DISPUTED' });
    expect(db.rows('boarding_handovers')).toHaveLength(0);

    // And a duplicate return reconciles once.
    const arrival = {
      intent_id: 'return-1',
      arrived_at: after(approvedAt, 60),
    };
    await recordExeatReturnTransition(
      prisma,
      leaveId,
      TENANT,
      HOUSE_PARENT,
      arrival,
      SCOPE,
    );
    await recordExeatReturnTransition(
      prisma,
      leaveId,
      TENANT,
      HOUSE_PARENT,
      arrival,
      SCOPE,
    );
    expect(db.rows('exeat_requests')[0]).toMatchObject({
      status: 'returned',
      sign_in_time: new Date(arrival.arrived_at),
    });
    expect(db.rows('boarding_occupancy_observations')).toHaveLength(1);
    expect(db.rows('boarding_return_discrepancies')).toHaveLength(0);

    // And the dormitory dashboard exposes no welfare/clinical details.
    const dashboard = await getDormitoryDashboard(prisma, TENANT, DORM, SCOPE);
    expect(dashboard.notice).toBe(DORMITORY_DASHBOARD_NOTICE);
    expect(Object.keys(dashboard).sort()).toEqual(
      [
        'counts',
        'dormitory_id',
        'name',
        'notice',
        'physical_state_counts',
      ].sort(),
    );
    expect(dashboard.counts.placements).toBe(1);
    expect(JSON.stringify(dashboard)).not.toMatch(PROTECTED_TEXT);
  });

  it('BP-BOARDING-PLACE-AC-001: Placement: a generic school role or availability count cannot assign a bed', async () => {
    const { db, prisma } = boardingSchool();
    db.seed('boarding_welfare_events', [
      {
        id: 'welfare-1',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        student_id: LEARNER,
        intent_id: 'welfare-intent-1',
        category: 'HEALTH_SUPPORT',
        detail: WELFARE_DETAIL,
        recorded_by: MATRON,
      },
    ]);
    const service = new BoardingAllocationsService(prisma);
    const place = (
      actorId: string,
      studentId: string,
      bed: string,
      intent: string,
      note: string | null = 'Inclusive review done by house leader',
    ) =>
      service.allocateBed({
        studentId,
        roomId: ROOM,
        bedNumber: bed,
        startDate: new Date('2026-01-15T00:00:00Z'),
        tenantId: TENANT,
        organizationScope: SCOPE,
        placementReason: 'Year 9 boarding placement',
        safeguardingReviewNote: note,
        intentId: intent,
        actorId,
      });

    // The room has free beds, yet a generic school role cannot assign one.
    expect(db.rows('dormitory_rooms')[0].capacity).toBe(2);
    expect(
      await refusal(place(TEACHER, LEARNER, '1', 'place-teacher')),
    ).toEqual({
      status: 403,
      code: 'BOARDING_CAPABILITY_REQUIRED',
    });
    expect(db.rows('bed_allocations')).toHaveLength(0);

    // A reviewer under a review-requiring policy must supply the review.
    expect(
      await refusal(
        place(HOUSE_LEADER, LEARNER, '1', 'place-unreviewed', null),
      ),
    ).toEqual({
      status: 400,
      code: 'SAFEGUARDING_REVIEW_REQUIRED',
    });
    expect(db.rows('bed_allocations')).toHaveLength(0);

    const placed = await place(HOUSE_LEADER, LEARNER, '1', 'place-1');
    expect(placed).toMatchObject({
      student_id: LEARNER,
      dormitory_id: DORM,
      bed_number: '1',
      status: 'occupied',
      allocated_by: HOUSE_LEADER,
      placement_policy_version: 1,
      effect_cardinality: 'ZERO_OR_ONE',
    });
    // Private welfare data is minimized: nothing from the welfare record is copied.
    expect(JSON.stringify(placed)).not.toMatch(
      /SENTINEL|asthma|grief|HEALTH_SUPPORT/,
    );
    expect(
      Object.keys(placed).filter((k) =>
        /welfare|health|clinical|counsel|conduct/i.test(k),
      ),
    ).toEqual([]);

    // Conflicting placements refuse: the same bed, and a second bed for the learner.
    expect(
      await refusal(place(HOUSE_LEADER, LEARNER_2, '1', 'place-2')),
    ).toEqual({
      status: 409,
      code: 'BED_TAKEN',
    });
    expect(await refusal(place(HOUSE_LEADER, LEARNER, '2', 'place-3'))).toEqual(
      {
        status: 400,
        code: 'NOT_ELIGIBLE',
      },
    );
    expect(db.rows('bed_allocations')).toHaveLength(1);

    // Prior placement history persists when the placement ends and a new one is made.
    await service.endBedAllocation(
      placed.id as string,
      TENANT,
      new Date('2026-02-01T00:00:00Z'),
      SCOPE,
      HOUSE_LEADER,
    );
    const moved = await place(HOUSE_LEADER, LEARNER, '2', 'place-4');
    const history = db
      .rows('bed_allocations')
      .filter((r) => r.student_id === LEARNER);
    expect(history).toHaveLength(2);
    expect(history.find((r) => r.id === placed.id)).toMatchObject({
      status: 'vacated',
      bed_number: '1',
      deallocation_date: new Date('2026-02-01T00:00:00Z'),
    });
    expect(moved).toMatchObject({ status: 'occupied', bed_number: '2' });
  });

  it('BP-BOARDING-OCCUPANCY-AC-001: Occupancy: a placement or granted leave cannot prove presence/absence', async () => {
    const { db, prisma } = boardingSchool();
    seedPlacement(db, LEARNER, '1');
    await approvedLeave(prisma);

    // A placement and a granted leave prove neither presence nor absence.
    const unobserved = await projectOccupancy(prisma, TENANT, [LEARNER], SCOPE);
    expect(unobserved.get(LEARNER)).toEqual({
      state: PHYSICAL_STATE.NOT_RECORDED,
      location: null,
      observed_at: null,
      observed_by: null,
    });

    const observe = (intent: string, at: string, location: string) =>
      recordOccupancy(prisma, TENANT, SCOPE, HOUSE_PARENT, {
        intent_id: intent,
        learner_id: LEARNER,
        location,
        physical_state: PHYSICAL_STATE.PRESENT,
        observed_at: at,
      } as never);
    await observe('occ-1', '2026-03-19T20:00:00.000Z', 'Hall A');
    // Duplicate roll-forward (same place and state, and an exact replay) changes nothing.
    await observe('occ-2', '2026-03-19T21:00:00.000Z', 'Hall A');
    await observe('occ-2', '2026-03-19T21:00:00.000Z', 'Hall A');
    expect(db.rows('boarding_occupancy_observations')).toHaveLength(2);
    expect(
      (await projectOccupancy(prisma, TENANT, [LEARNER], SCOPE)).get(LEARNER),
    ).toMatchObject({
      state: PHYSICAL_STATE.PRESENT,
      location: 'Hall A',
    });

    // Simultaneous moves at the same instant expose uncertainty for a person.
    await observe('occ-3', '2026-03-19T22:00:00.000Z', 'Hall A');
    const contested = await refusal(
      observe('occ-4', '2026-03-19T22:00:00.000Z', 'Hall B'),
    );
    expect(contested).toEqual({
      status: 409,
      code: 'BOARDING.OCCUPANCY.UNCERTAIN_STATE',
    });
    expect(
      (await projectOccupancy(prisma, TENANT, [LEARNER], SCOPE)).get(LEARNER)
        ?.state,
    ).toBe(PHYSICAL_STATE.NOT_RECORDED);
    const items = await listReconciliationItems(
      prisma as unknown as Prisma.TransactionClient,
      TENANT,
      HOUSE_PARENT,
      {},
      SCOPE,
    );
    expect(items.data.map((i) => [i.kind, i.learner_id])).toEqual([
      ['UNCERTAIN_OCCUPANCY', LEARNER],
    ]);

    // Bed capacity is conserved: one occupied bed, still one placement.
    expect(db.rows('bed_allocations')).toEqual([
      expect.objectContaining({
        student_id: LEARNER,
        status: 'occupied',
        bed_number: '1',
      }),
    ]);
    expect(
      (await getDormitoryDashboard(prisma, TENANT, DORM, SCOPE)).counts
        .placements,
    ).toBe(1);
  });

  it('BP-BOARDING-ROLL-CALL-AC-001: Roll call: unmarked learners never default to present or misconduct', async () => {
    const { db, prisma } = boardingSchool();
    seedPlacement(db, LEARNER, '1');
    seedPlacement(db, LEARNER_2, '2');

    const roll = await openRollCall(prisma, TENANT, SCOPE, HOUSE_PARENT, {
      dormitory_id: DORM,
      roll_date: '2026-03-19',
    } as never);
    expect(roll.version).toBe(1);
    expect(db.rows('boarding_roll_call_entries').map((e) => e.status)).toEqual([
      'UNMARKED',
      'UNMARKED',
    ]);

    await submitRollCall(prisma, TENANT, SCOPE, HOUSE_PARENT, roll.id, {
      intent_id: 'roll-submit-1',
      base_version: 1,
      entries: [{ learner_id: LEARNER, status: 'PRESENT_OBSERVED' }],
    } as never);
    // A second house parent submits from the stale version-1 roster.
    const stale = await refusal(
      submitRollCall(prisma, TENANT, SCOPE, 'house-parent-2', roll.id, {
        intent_id: 'roll-submit-2',
        base_version: 1,
        entries: [
          { learner_id: LEARNER, status: 'NOT_SEEN' },
          { learner_id: LEARNER_2, status: 'PRESENT_OBSERVED' },
        ],
      } as never),
    );
    expect(stale).toEqual({
      status: 409,
      code: 'BOARDING.ROLL_CALL.STALE_ROSTER',
    });

    const read = await getRollCall(prisma, TENANT, SCOPE, roll.id, {});
    // Unmarked learners never default to present or misconduct.
    expect(read.entries).toEqual([
      expect.objectContaining({
        student_id: LEARNER,
        status: 'PRESENT_OBSERVED',
        marked_by: HOUSE_PARENT,
      }),
      expect.objectContaining({
        student_id: LEARNER_2,
        status: 'UNMARKED',
        marked_by: null,
        marked_at: null,
      }),
    ]);
    expect([...ROLL_CALL_STATUSES]).toEqual([
      'UNMARKED',
      'PRESENT_OBSERVED',
      'NOT_SEEN',
    ]);
    expect(JSON.stringify(read)).not.toMatch(/misconduct|absent|ABSENT/i);
    // Stale-roster submissions preserve both versions.
    expect(read.roll_call.version).toBe(2);
    expect(read.conflicting_submissions).toEqual([
      expect.objectContaining({
        base_version: 1,
        submitted_by: 'house-parent-2',
        entries: [
          { learner_id: LEARNER, status: 'NOT_SEEN' },
          { learner_id: LEARNER_2, status: 'PRESENT_OBSERVED' },
        ],
      }),
    ]);
    // The roll call writes no occupancy fact and the app stays supplemental.
    expect(db.rows('boarding_occupancy_observations')).toHaveLength(0);
    const dashboard = await getDormitoryDashboard(prisma, TENANT, DORM, SCOPE);
    expect(dashboard.notice).toBe(
      'App supports, does not replace, physical safeguarding procedure.',
    );
  });

  it('BP-BOARDING-LEAVE-APPROVE-AC-001: Leave approval: a parent message or requested departure time cannot grant leave', async () => {
    const { db, prisma } = boardingSchool();
    seedPlacement(db, LEARNER, '1');
    // A parent message and a requested departure time arrive as a request.
    const leave = await fileLeave(prisma);
    expect(leave).toMatchObject({
      status: 'pending',
      approved_by: null,
      approved_at: null,
    });
    expect(new Date(leave.leave_start as Date).getTime()).toBeLessThan(
      Date.now(),
    );
    const reviewed = await recordCustodyReview(
      prisma,
      leave.id,
      TENANT,
      'Custody checked',
      SCOPE,
    );
    expect(reviewed).toMatchObject({ status: 'pending', policy_version: 1 });

    // Changed custody requires a fresh review before any approval.
    db.rows('student_guardians')[0].custody_rights = 'supervised';
    const changed = await currentCustody(prisma);
    expect(
      await refusal(
        approveExeatWithCustodyCheck(
          prisma,
          leave.id,
          TENANT,
          APPROVER,
          SCOPE,
          {
            intentId: 'approve-1',
            custodySnapshotRef: changed,
          },
        ),
      ),
    ).toEqual({ status: 409, code: 'CUSTODY_CHANGED' });
    expect(db.rows('exeat_requests')[0].status).toBe('pending');
    await recordCustodyReview(
      prisma,
      leave.id,
      TENANT,
      'Supervised custody re-reviewed',
      SCOPE,
    );

    // Changed policy requires a fresh review too.
    db.seed('boarding_leave_policy_versions', [
      {
        id: 'leave-policy-2',
        tenant_id: TENANT,
        organization_id: SCHOOL,
        version: 2,
      },
    ]);
    expect(
      await refusal(
        approveExeatWithCustodyCheck(
          prisma,
          leave.id,
          TENANT,
          APPROVER,
          SCOPE,
          {
            intentId: 'approve-2',
            custodySnapshotRef: changed,
          },
        ),
      ),
    ).toEqual({ status: 409, code: 'POLICY_CHANGED' });
    await recordCustodyReview(
      prisma,
      leave.id,
      TENANT,
      'Policy v2 reviewed',
      SCOPE,
    );

    const approved = await approveExeatWithCustodyCheck(
      prisma,
      leave.id,
      TENANT,
      APPROVER,
      SCOPE,
      {
        intentId: 'approve-3',
        custodySnapshotRef: changed,
      },
    );
    expect(approved).toMatchObject({
      status: 'approved',
      approved_by: APPROVER,
      sign_out_time: null,
    });

    // Correction by another reviewer reopens; the original decider cannot redecide.
    await reopenLeaveForReview(
      prisma,
      {
        id: leave.id,
        tenantId: TENANT,
        actorId: REVIEWER,
        kind: 'CORRECTION',
        reason: 'Pickup person differs from the custody record',
        baseVersion: 1,
        intentId: 'correct-1',
      },
      SCOPE,
    );
    expect(
      await refusal(
        rejectExeatWithHistory(
          prisma,
          leave.id,
          TENANT,
          APPROVER,
          'Refused',
          SCOPE,
          {
            intentId: 'reject-0',
            custodySnapshotRef: null,
          },
        ),
      ),
    ).toEqual({ status: 403, code: 'CONFLICTED_REVIEWER' });
    await rejectExeatWithHistory(
      prisma,
      leave.id,
      TENANT,
      APPROVER_2,
      'Pickup person not on custody record',
      SCOPE,
      {
        intentId: 'reject-1',
        custodySnapshotRef: null,
      },
    );
    // Appeal of the rejection is retained as a further version.
    await reopenLeaveForReview(
      prisma,
      {
        id: leave.id,
        tenantId: TENANT,
        actorId: REVIEWER,
        kind: 'APPEAL',
        reason: 'Guardian supplied the court order',
        baseVersion: 3,
        intentId: 'appeal-1',
      },
      SCOPE,
    );
    expect(db.rows('exeat_requests')[0]).toMatchObject({
      status: 'pending',
      rejection_reason: 'Pickup person not on custody record',
      appeal_reason: 'Guardian supplied the court order',
    });
    expect(
      db
        .rows('boarding_leave_decisions')
        .map((d) => [d.version, d.kind, d.outcome, d.decided_by, d.reason]),
    ).toEqual([
      [
        1,
        'DECISION',
        'APPROVED',
        APPROVER,
        'Approved after custody and policy review',
      ],
      [
        2,
        'CORRECTION',
        'PENDING_REVIEW',
        REVIEWER,
        'Pickup person differs from the custody record',
      ],
      [
        3,
        'DECISION',
        'REJECTED',
        APPROVER_2,
        'Pickup person not on custody record',
      ],
      [
        4,
        'APPEAL',
        'PENDING_REVIEW',
        REVIEWER,
        'Guardian supplied the court order',
      ],
    ]);
  });

  it('BP-BOARDING-DEPART-AC-001: Departure: approved leave does not mean the learner departed', async () => {
    const { db, prisma } = boardingSchool();
    seedPlacement(db, LEARNER, '1');
    const leaveId = await approvedLeave(prisma);
    const approvedAt = db.rows('exeat_requests')[0].approved_at as Date;

    // Approved leave does not mean the learner departed.
    expect(db.rows('exeat_requests')[0]).toMatchObject({
      status: 'approved',
      sign_out_time: null,
    });
    expect(db.rows('boarding_departures')).toHaveLength(0);
    expect(
      (await projectOccupancy(prisma, TENANT, [LEARNER], SCOPE)).get(LEARNER)
        ?.state,
    ).toBe(PHYSICAL_STATE.NOT_RECORDED);

    const departure = {
      intent_id: 'depart-1',
      departed_at: after(approvedAt, 5),
      recipient_name: 'Mary Adina',
      recipient_relationship: 'mother',
    };
    // Current scope: another school cannot record it, and learns nothing.
    expect(
      await refusal(
        recordDeparture(
          prisma,
          leaveId,
          TENANT,
          HOUSE_PARENT,
          departure,
          OUT_OF_SCOPE,
        ),
      ),
    ).toEqual({
      status: 404,
      code: undefined,
    });
    // Time evidence: a departure before the approval is out of order.
    expect(
      await refusal(
        recordDeparture(
          prisma,
          leaveId,
          TENANT,
          HOUSE_PARENT,
          {
            ...departure,
            intent_id: 'depart-early',
            departed_at: after(approvedAt, -60),
          },
          SCOPE,
        ),
      ),
    ).toEqual({ status: 409, code: 'TRANSITION_OUT_OF_ORDER' });
    expect(db.rows('boarding_departures')).toHaveLength(0);

    const recorded = await recordDeparture(
      prisma,
      leaveId,
      TENANT,
      HOUSE_PARENT,
      departure,
      SCOPE,
    );
    expect(recorded).toMatchObject({
      exeat_id: leaveId,
      organization_id: SCHOOL,
      departed_at: new Date(departure.departed_at),
      recipient_name: 'Mary Adina',
      recipient_relationship: 'mother',
      recorded_by: HOUSE_PARENT,
    });
    expect(db.rows('exeat_requests')[0]).toMatchObject({
      status: 'departed',
      sign_out_time: new Date(departure.departed_at),
      sign_out_by: HOUSE_PARENT,
    });

    // A duplicated response reconciles to the one actual transition.
    const replay = await recordDeparture(
      prisma,
      leaveId,
      TENANT,
      HOUSE_PARENT,
      departure,
      SCOPE,
    );
    expect(replay).toEqual(recorded);
    expect(
      await refusal(
        recordDeparture(
          prisma,
          leaveId,
          TENANT,
          HOUSE_PARENT,
          { ...departure, recipient_name: 'Someone Else' },
          SCOPE,
        ),
      ),
    ).toEqual({ status: 409, code: 'INTENT_CONFLICT' });
    expect(
      await refusal(
        recordDeparture(
          prisma,
          leaveId,
          TENANT,
          HOUSE_PARENT,
          { ...departure, intent_id: 'depart-2' },
          SCOPE,
        ),
      ),
    ).toEqual({ status: 409, code: 'ALREADY_DEPARTED' });
    expect(db.rows('boarding_departures')).toHaveLength(1);
  });

  it('BP-BOARDING-HANDOVER-AC-001: Handover: a leave approval, guardian label or contact number alone cannot authorize handover', async () => {
    const { db, prisma } = boardingSchool();
    seedPlacement(db, LEARNER, '1');
    const leaveId = await approvedLeave(prisma);
    const approvedAt = db.rows('exeat_requests')[0].approved_at as Date;
    await recordDeparture(
      prisma,
      leaveId,
      TENANT,
      HOUSE_PARENT,
      {
        intent_id: 'depart-1',
        departed_at: after(approvedAt, 5),
        recipient_name: 'Mary Adina +254712345678',
        recipient_relationship: 'mother',
      },
      SCOPE,
    );
    const handover = (recipient: string, intent: string) =>
      recordHandover(
        prisma,
        leaveId,
        TENANT,
        GATE,
        {
          intent_id: intent,
          leave_id: leaveId,
          recipient_authorization_id: recipient,
          handed_over_at: after(approvedAt, 10),
          evidence_ref: 'gate-log-7',
        },
        SCOPE,
      );

    // A leave approval, a guardian label or a contact number alone cannot authorize.
    for (const [recipient, intent] of [
      [leaveId, 'handover-leave'],
      ['link-1', 'handover-guardian-label'],
      ['+254712345678', 'handover-phone'],
    ]) {
      expect(await refusal(handover(recipient, intent))).toEqual({
        status: 422,
        code: 'RECIPIENT_NOT_AUTHORIZED',
      });
    }
    expect(db.rows('boarding_handovers')).toHaveLength(0);

    // Disputed recipient authority triggers the human safety procedure.
    const disputed = await createRecipientAuthorization(
      prisma,
      TENANT,
      HOUSE_LEADER,
      {
        intent_id: 'auth-1',
        student_id: LEARNER,
        recipient_name: 'Uncle Joseph',
        recipient_relationship: 'uncle',
      },
      SCOPE,
    );
    const safetyCase = await disputeRecipientAuthorization(
      prisma,
      disputed.id,
      TENANT,
      HOUSE_LEADER,
      { intent_id: 'dispute-1', reason: 'Mother disputes uncle collection' },
      SCOPE,
    );
    expect(safetyCase).toMatchObject({
      student_id: LEARNER,
      recipient_authorization_id: disputed.id,
      opened_by: HOUSE_LEADER,
    });
    expect(await refusal(handover(disputed.id, 'handover-disputed'))).toEqual({
      status: 409,
      code: 'DISPUTED',
    });
    expect(db.rows('boarding_handovers')).toHaveLength(0);
    // Minimum evidence retention: ids only in the audit facts, no contact data.
    const audit = db.rows('audit_logs');
    expect(audit.map((a) => a.action)).toEqual([
      'boarding.recipient_authorization.create',
      'boarding.recipient_authorization.dispute',
    ]);
    expect(JSON.stringify(audit.map((a) => a.changes))).not.toMatch(
      /\+?\d{9,}|Uncle|Mary|phone|contact/,
    );

    // An explicit, currently active authorization admits the handover.
    const active = await createRecipientAuthorization(
      prisma,
      TENANT,
      HOUSE_LEADER,
      {
        intent_id: 'auth-2',
        student_id: LEARNER,
        recipient_name: 'Mary Adina',
        recipient_relationship: 'mother',
        recipient_user_id: RECIPIENT_USER,
      },
      SCOPE,
    );
    const done = await handover(active.id, 'handover-ok');
    expect(done).toMatchObject({
      exeat_id: leaveId,
      recipient_authorization_id: active.id,
      evidence_ref: 'gate-log-7',
      recorded_by: GATE,
    });
    expect(
      Object.keys(done).filter((k) => /phone|contact|guardian/i.test(k)),
    ).toEqual([]);
    expect(db.rows('boarding_handovers')).toHaveLength(1);
  });

  it('BP-BOARDING-RETURN-AC-001: Return: expected return time is not observed arrival', async () => {
    const { db, prisma } = boardingSchool();
    seedPlacement(db, LEARNER, '1');
    db.seed('disciplinary_incidents', [
      {
        id: 'incident-1',
        tenant_id: TENANT,
        student_id: LEARNER,
        status: 'open',
      },
    ]);
    db.seed('clinic_visits', [
      { id: 'visit-1', tenant_id: TENANT, student_id: LEARNER, status: 'open' },
    ]);
    const leaveId = await approvedLeave(prisma);
    // The leave was approved three hours ago; its expected return has passed.
    const approvedAt = new Date(Date.now() - 3 * 60 * 60_000);
    db.rows('exeat_requests')[0].approved_at = approvedAt;
    db.rows('exeat_requests')[0].leave_end = new Date(
      approvedAt.getTime() + 30 * 60_000,
    );
    const expectedReturn = db.rows('exeat_requests')[0].leave_end as Date;
    await recordDeparture(
      prisma,
      leaveId,
      TENANT,
      HOUSE_PARENT,
      {
        intent_id: 'depart-1',
        departed_at: after(approvedAt, 5),
        recipient_name: 'Mary Adina',
        recipient_relationship: 'mother',
      },
      SCOPE,
    );

    // Left unrecorded: expected return time is not observed arrival.
    expect(db.rows('exeat_requests')[0]).toMatchObject({
      status: 'departed',
      sign_in_time: null,
    });
    expect(
      (await projectOccupancy(prisma, TENANT, [LEARNER], SCOPE)).get(LEARNER)
        ?.state,
    ).toBe(PHYSICAL_STATE.NOT_RECORDED);
    const overdue = await listReconciliationItems(
      prisma as unknown as Prisma.TransactionClient,
      TENANT,
      MATRON,
      {},
      SCOPE,
    );
    expect(overdue.data).toEqual([
      expect.objectContaining({
        kind: 'RETURN_OVERDUE',
        detail_kind: 'OVERDUE_NOT_ARRIVED',
        expected_return_at: expectedReturn,
        observations: [
          expect.objectContaining({ kind: 'DEPARTURE', status: 'RECORDED' }),
          expect.objectContaining({
            kind: 'RETURN',
            status: 'NOT_RECORDED',
            observed_at: null,
          }),
        ],
      }),
    ]);

    // Recorded: the sign-in is the observed arrival, not the expectation.
    const arrival = {
      intent_id: 'return-1',
      arrived_at: after(approvedAt, 95),
    };
    await recordExeatReturnTransition(
      prisma,
      leaveId,
      TENANT,
      HOUSE_PARENT,
      arrival,
      SCOPE,
    );
    expect(db.rows('exeat_requests')[0]).toMatchObject({
      status: 'returned',
      sign_in_time: new Date(arrival.arrived_at),
      sign_in_by: HOUSE_PARENT,
      is_late_return: true,
    });
    // Replayed: duplicate capture restores occupancy once.
    await recordExeatReturnTransition(
      prisma,
      leaveId,
      TENANT,
      HOUSE_PARENT,
      arrival,
      SCOPE,
    );
    expect(
      await refusal(
        recordExeatReturnTransition(
          prisma,
          leaveId,
          TENANT,
          'house-parent-2',
          { intent_id: 'return-2', arrived_at: after(approvedAt, 97) },
          SCOPE,
        ),
      ),
    ).toEqual({ status: 409, code: 'ALREADY_RETURNED' });
    expect(db.rows('boarding_occupancy_observations')).toEqual([
      expect.objectContaining({
        student_id: LEARNER,
        physical_state: PHYSICAL_STATE.PRESENT,
        observed_at: new Date(arrival.arrived_at),
      }),
    ]);
    expect(
      (await projectOccupancy(prisma, TENANT, [LEARNER], SCOPE)).get(LEARNER)
        ?.state,
    ).toBe(PHYSICAL_STATE.PRESENT);

    // The unresolved discrepancy stays visible to authorized welfare actors.
    const open = await listOpenReturnDiscrepancies(prisma, TENANT, 25, SCOPE);
    expect(open).toEqual([
      expect.objectContaining({
        exeat_id: leaveId,
        kind: 'DUPLICATE_RETURN',
        status: 'open',
      }),
    ]);
    expect(Object.keys(open[0]).sort()).toEqual(
      ['created_at', 'exeat_id', 'id', 'kind', 'observed_at', 'status'].sort(),
    );
    const visible = await listReconciliationItems(
      prisma as unknown as Prisma.TransactionClient,
      TENANT,
      MATRON,
      {},
      SCOPE,
    );
    expect(visible.data.map((i) => [i.kind, i.detail_kind])).toEqual([
      ['RETURN_DISCREPANCY', 'DUPLICATE_RETURN'],
    ]);
    // Incident and health workflows are not silently closed.
    expect(db.rows('disciplinary_incidents')[0].status).toBe('open');
    expect(db.rows('clinic_visits')[0].status).toBe('open');
  });

  it('BP-BOARDING-WELFARE-AC-001: Welfare: a dormitory dashboard cannot reveal health/conduct/counseling detail', async () => {
    const { db, prisma } = boardingSchool();
    seedPlacement(db, LEARNER, '1');

    // A matron in the purpose-limited audience records the support event.
    const event = await recordWelfareEvent(
      prisma,
      TENANT,
      MATRON,
      {
        intent_id: 'welfare-1',
        learner_id: LEARNER,
        category: 'COUNSELLING_SUPPORT',
        detail: WELFARE_DETAIL,
      },
      SCOPE,
    );
    expect(event).toMatchObject({
      student_id: LEARNER,
      category: 'COUNSELLING_SUPPORT',
      escalation_status: 'NOT_ESCALATED',
      recorded_by: MATRON,
    });
    expect(db.rows('boarding_welfare_events')[0].grants_authority).toBe(false);

    // Other staff: no welfare write, no welfare read.
    expect(
      await refusal(
        recordWelfareEvent(
          prisma,
          TENANT,
          HOUSE_PARENT,
          {
            intent_id: 'welfare-2',
            learner_id: LEARNER,
            category: 'HEALTH_SUPPORT',
            detail: 'x',
          },
          SCOPE,
        ),
      ),
    ).toMatchObject({ status: 403 });
    expect(
      await refusal(
        listWelfareEvents(
          prisma,
          TENANT,
          HOUSE_PARENT,
          { learner_id: LEARNER },
          SCOPE,
        ),
      ),
    ).toMatchObject({ status: 403 });

    // The dormitory dashboard cannot reveal health/conduct/counseling detail.
    const dashboard = await getDormitoryDashboard(prisma, TENANT, DORM, SCOPE);
    expect(JSON.stringify(dashboard)).not.toMatch(PROTECTED_TEXT);
    expect(dashboard.counts.placements).toBe(1);

    // The professional audience reads it, and the read is audited by count only.
    const page = await listWelfareEvents(
      prisma,
      TENANT,
      MATRON,
      { learner_id: LEARNER },
      SCOPE,
    );
    expect(page.data).toEqual([
      expect.objectContaining({ detail: WELFARE_DETAIL }),
    ]);
    expect(
      JSON.stringify(db.rows('audit_logs').map((a) => a.changes)),
    ).not.toMatch(/SENTINEL/);

    // Support recording grants no disciplinary or clinical authority, and
    // lawful escalation stays a separate operation (nothing escalated here).
    expect(db.rows('disciplinary_incidents')).toHaveLength(0);
    expect(db.rows('clinic_visits')).toHaveLength(0);
    expect(db.rows('boarding_welfare_events')).toEqual([
      expect.objectContaining({
        escalation_status: 'NOT_ESCALATED',
        grants_authority: false,
      }),
    ]);
    expect(db.rows('audit_logs').map((a) => a.action)).toEqual([
      'boarding.welfare_event.record',
      'boarding.welfare.read',
    ]);
  });
});
