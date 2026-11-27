import {
  ConflictException,
  ExecutionContext,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { defer, from, lastValueFrom } from 'rxjs';
import { Prisma } from '@prisma/client';
import { AttendanceMarkService } from './attendance-mark.service';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { attendanceMarkAuthorizationFromRequest } from './attendance-mark-authorization.helper';
import { PrismaService } from '../prisma/prisma.service';
import * as bulkPolicy from './attendance-bulk-policy.helper';
import { AuditService } from '../audit/audit.service';
import { NotificationService } from '../notifications/notification.service';

/*
 * Behaviour tests for committing a class register through the real
 * IdempotencyInterceptor -> AttendanceMarkService.markBulkAttendance path.
 * Persistence is an in-memory Prisma fake (no Postgres): key reservation is
 * atomic (P2002 on duplicate create) and $transaction runs serially, which is
 * what Serializable isolation gives this unit for a single class register.
 */

type Row = Record<string, any>;

const TENANT = 'tenant-1';
const DATE = '2026-08-24';
const TEACHER_A = {
  userId: 'teacher-a',
  rows: [{ role: 'teacher', organization_id: 'org-a' }],
  scope: { tenantWide: false, organizationIds: ['org-a'] },
};

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([field, cond]) => {
    if (field === 'select' || field === 'take') return true;
    if (cond && typeof cond === 'object' && 'in' in cond) {
      return (cond.in as unknown[]).includes(row[field]);
    }
    // FR-016: `{ not: null }` — a register with an unresolved leaf never matches.
    if (cond && typeof cond === 'object' && 'not' in cond) {
      return (row[field] ?? null) !== cond.not;
    }
    if (cond && typeof cond === 'object' && ('gte' in cond || 'lt' in cond)) {
      const value = (row[field] as Date).getTime();
      return (
        (!('gte' in cond) || value >= (cond.gte as Date).getTime()) &&
        (!('lt' in cond) || value < (cond.lt as Date).getTime())
      );
    }
    if (cond instanceof Date) {
      return (
        row[field] instanceof Date &&
        (row[field] as Date).toISOString().slice(0, 10) ===
          cond.toISOString().slice(0, 10)
      );
    }
    if (cond && typeof cond === 'object') {
      throw new Error(`fake prisma: unsupported where on ${field}`);
    }
    if (row[field] instanceof Date) {
      return (row[field] as Date).toISOString().slice(0, 10) === cond;
    }
    return row[field] === cond;
  });
}

function applyData(row: Row, data: Row) {
  for (const [field, value] of Object.entries(data)) {
    if (value && typeof value === 'object' && 'increment' in value) {
      row[field] = Number(row[field] ?? 0) + Number(value.increment);
    } else {
      row[field] = value;
    }
  }
}

function createFakeDb(serializationAborts = 0) {
  const idempotency = new Map<string, Row>();
  const records: Row[] = [];
  const entries: Row[] = [];
  const classes = [
    { id: 'class-a', tenant_id: TENANT, organization_id: 'org-a' },
    { id: 'class-b', tenant_id: TENANT, organization_id: 'org-b' },
    { id: 'class-x', tenant_id: 'tenant-2', organization_id: 'org-x' },
  ];
  const students = [{ id: 's1' }, { id: 's2' }];
  let nextId = 1;
  const id = () => `row-${nextId++}`;

  const attendance_records = {
    findMany: async ({ where }: { where?: Row }) =>
      records.filter((r) => matches(r, where)),
    updateMany: async ({ where, data }: { where: Row; data: Row }) => {
      const hit = records.filter((r) => matches(r, where));
      hit.forEach((r) => applyData(r, data));
      return { count: hit.length };
    },
    upsert: async ({
      where,
      create,
      update,
    }: {
      where: Row;
      create: Row;
      update: Row;
    }) => {
      const key = where.tenant_id_class_id_date;
      let row = records.find((r) => matches(r, key));
      if (!row) {
        // updated_at mirrors the column default; it is the aggregate version.
        row = { id: id(), updated_at: new Date(), ...create };
        records.push(row);
      } else {
        applyData(row, update);
      }
      return row;
    },
  };

  const attendance_entries = {
    findMany: async ({ where }: { where?: Row }) =>
      entries.filter((e) => matches(e, where)),
    update: async ({ where, data }: { where: Row; data: Row }) => {
      const row = entries.find((e) => matches(e, where));
      if (!row) throw new Error('fake prisma: entry not found');
      applyData(row, data);
      return row;
    },
    upsert: async ({
      where,
      create,
      update,
    }: {
      where: Row;
      create: Row;
      update: Row;
    }) => {
      const pair = where.attendance_record_id_student_id;
      let row = entries.find((e) =>
        matches(e, {
          ...pair,
          tenant_id: where.tenant_id,
          organization_id: where.organization_id,
        }),
      );
      if (!row) {
        row = { id: id(), ...create };
        entries.push(row);
      } else {
        applyData(row, update);
      }
      return row;
    },
  };

  const tx = {
    tenants: {
      findUnique: async () => ({ timezone: 'Africa/Nairobi' }),
    },
    classes: {
      findFirst: async ({ where }: { where: Row }) =>
        classes.find((c) => matches(c, where)) ?? null,
    },
    class_sections: { findMany: async () => [] },
    class_subjects: {
      // The assigned subject teacher of class-a only.
      findFirst: async ({ where }: { where: Row }) =>
        where.teacher_id === 'teacher-a' && where.tenant_id === TENANT
          ? { id: 'cs-1' }
          : null,
    },
    staff: { findFirst: async () => null },
    student_enrollments: {
      findMany: async ({ where }: { where: Row }) =>
        (where.student_id.in as string[]).map((student_id) => ({ student_id })),
    },
    students: {
      findMany: async ({ where }: { where: Row }) =>
        students.filter((s) => matches(s, where)),
    },
    student_guardians: { findMany: async () => [] },
    attendance_records,
    attendance_entries,
  };

  // Serial execution stands in for Serializable isolation on this unit. Each
  // configured abort rolls back before any write, like a PostgreSQL 40001.
  let queue: Promise<unknown> = Promise.resolve();
  let abortsLeft = serializationAborts;
  const prisma = {
    ...tx,
    idempotency_keys: {
      create: async ({ data }: { data: Row }) => {
        if (idempotency.has(data.key)) {
          throw Object.assign(new Error('unique'), { code: 'P2002' });
        }
        idempotency.set(data.key, { ...data });
        return data;
      },
      findFirst: async ({ where }: { where: Row }) => {
        const row = idempotency.get(where.key);
        return row
          ? { response: row.response, expires_at: row.expires_at }
          : null;
      },
      update: async ({ where, data }: { where: Row; data: Row }) => {
        const row = idempotency.get(where.key);
        if (!row) throw new Error('fake prisma: no idempotency row');
        // Mirror the JSON column only: the stored response is a JSON copy.
        applyData(row, {
          ...data,
          ...(data.response !== undefined
            ? { response: JSON.parse(JSON.stringify(data.response)) }
            : {}),
        });
        return row;
      },
      updateMany: async ({ where, data }: { where: Row; data: Row }) => {
        const row = idempotency.get(where.key);
        if (!row) return { count: 0 };
        applyData(row, data);
        return { count: 1 };
      },
      // Release only the exact PENDING claim, like the real conditional delete.
      deleteMany: async ({ where }: { where: Row }) => {
        const row = idempotency.get(where.key);
        if (
          !row ||
          JSON.stringify(row.response) !== JSON.stringify(where.response.equals)
        ) {
          return { count: 0 };
        }
        idempotency.delete(where.key);
        return { count: 1 };
      },
    },
    $transaction: <T>(fn: (client: typeof tx) => Promise<T>) => {
      if (abortsLeft > 0) {
        abortsLeft -= 1;
        return Promise.reject(
          new Prisma.PrismaClientKnownRequestError('could not serialize', {
            code: 'P2034',
            clientVersion: 'test',
          }),
        );
      }
      const run = queue.then(() => fn(tx));
      queue = run.catch(() => undefined);
      return run;
    },
  };

  return { prisma, records, entries, idempotency };
}

// These specs drive the bulk commit for a school that approved bulk marking
// (BP-ATTENDANCE-BULK-001); the refusal path is covered in attendance-mark.service.spec.ts.
let bulkPolicySpy: jest.SpyInstance;
beforeEach(() => {
  bulkPolicySpy = jest
    .spyOn(bulkPolicy, 'isAttendanceBulkMarkingApproved')
    .mockReturnValue(true);
});
afterEach(() => {
  bulkPolicySpy.mockRestore();
});

describe('attendance register commit idempotency (behaviour)', () => {
  let db: ReturnType<typeof createFakeDb>;
  let service: AttendanceMarkService;
  let interceptor: IdempotencyInterceptor;
  let executions: number;

  beforeEach(() => {
    db = createFakeDb();
    executions = 0;
    service = new AttendanceMarkService(
      db.prisma as unknown as PrismaService,
      { notifyAbsence: jest.fn() } as unknown as NotificationService,
      { log: jest.fn() } as unknown as AuditService,
    );
    interceptor = new IdempotencyInterceptor(
      db.prisma as unknown as PrismaService,
    );
  });

  // Drives one HTTP commit through the global interceptor, then the controller
  // step (authorization from the guard context) and the real service method.
  const commit = (
    key: string | undefined,
    body: {
      classId: string;
      date: string;
      studentIds: string[];
      status: string;
    },
    actor = TEACHER_A,
  ) => {
    const req: Row = {
      method: 'POST',
      path: '/api/v1/attendance/records/bulk',
      url: '/api/v1/attendance/records/bulk',
      headers: key ? { 'idempotency-key': key } : {},
      body,
      query: {},
      params: {},
      user: { sub: actor.userId, tenant_id: TENANT },
      tenantId: TENANT,
      userRoles: ['teacher'],
      authorizedRoleRows: actor.rows,
      roleRows: actor.rows,
      organizationScope: actor.scope,
    };
    const context = {
      switchToHttp: () => ({ getRequest: () => req }),
      getHandler: () => function handler() {},
      getClass: () => class Controller {},
    } as unknown as ExecutionContext;
    const next = {
      handle: () =>
        defer(() => {
          executions += 1;
          return from(
            service.markBulkAttendance(
              attendanceMarkAuthorizationFromRequest(req as never),
              body.classId,
              new Date(body.date),
              body.studentIds,
              body.status,
            ),
          );
        }),
    };
    return lastValueFrom(interceptor.intercept(context, next));
  };

  const body = {
    classId: 'class-a',
    date: DATE,
    studentIds: ['s1', 's2'],
    status: 'present',
  };

  it('commit then identical replay returns the first result with one set of rows', async () => {
    const first = await commit('register-a1', body);
    const snapshotAfterFirst = JSON.stringify(db.records);
    const second = await commit('register-a1', body);

    expect(executions).toBe(1);
    expect(second).toEqual(JSON.parse(JSON.stringify(first)));
    expect(db.records).toHaveLength(1);
    expect(db.entries).toHaveLength(2);
    expect(JSON.stringify(db.records)).toBe(snapshotAfterFirst);
  });

  it('two concurrent commits with the same key: exactly one writes, the other is refused', async () => {
    const settled = await Promise.allSettled([
      commit('register-a2', body),
      commit('register-a2', body),
    ]);

    const fulfilled = settled.filter((s) => s.status === 'fulfilled');
    const rejected = settled.filter(
      (s): s is PromiseRejectedResult => s.status === 'rejected',
    );
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(rejected[0].reason).toBeInstanceOf(ConflictException);
    expect(executions).toBe(1);
    expect(db.records).toHaveLength(1);
    expect(db.entries).toHaveLength(2);
  });

  it('a serialization-exhausted first commit is refused retryably, and the same-key retry commits once', async () => {
    // Three aborts exhaust the bounded Serializable replay: nothing committed.
    db = createFakeDb(3);
    service = new AttendanceMarkService(
      db.prisma as unknown as PrismaService,
      { notifyAbsence: jest.fn() } as unknown as NotificationService,
      { log: jest.fn() } as unknown as AuditService,
    );
    interceptor = new IdempotencyInterceptor(
      db.prisma as unknown as PrismaService,
    );

    const first = await commit('register-a7', body).catch((e: unknown) => e);

    expect(first).toBeInstanceOf(ConflictException);
    expect((first as ConflictException).getResponse()).toEqual(
      expect.objectContaining({
        code: 'ATTENDANCE.REGISTER.NOT_SAVED_RETRYABLE',
      }),
    );
    expect(db.records).toHaveLength(0);
    expect(db.entries).toHaveLength(0);

    // Contention has cleared; the unchanged draft retries under the SAME key.
    await commit('register-a7', body);

    expect(executions).toBe(2);
    expect(db.records).toHaveLength(1);
    expect(db.entries).toHaveLength(2);
  });

  it('same key with a different payload is 409 and changes nothing', async () => {
    await commit('register-a3', body);
    const entriesBefore = JSON.stringify(db.entries);

    const changed = {
      ...body,
      studentIds: ['s1', 's2'],
      status: 'absent',
    };
    const error = await commit('register-a3', changed).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).getResponse()).toEqual(
      expect.objectContaining({
        code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      }),
    );
    expect(executions).toBe(1);
    expect(JSON.stringify(db.entries)).toBe(entriesBefore);
    expect(db.entries.every((e) => e.status === 'present')).toBe(true);
  });

  it("another school's class answers 404 and nothing is written", async () => {
    const error = await commit('register-a4', {
      ...body,
      classId: 'class-b',
    }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(NotFoundException);
    expect(db.records).toHaveLength(0);
    expect(db.entries).toHaveLength(0);
  });

  it('a class in another tenant answers 404, not a scope-revealing 403', async () => {
    const error = await commit('register-a5', {
      ...body,
      classId: 'class-x',
    }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(NotFoundException);
    expect(db.records).toHaveLength(0);
  });

  it('a teacher not assigned to a class in their own school still gets 403', async () => {
    const error = await commit(
      'register-a6',
      {
        ...body,
        classId: 'class-a',
      },
      { ...TEACHER_A, userId: 'teacher-unassigned' },
    ).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ForbiddenException);
    expect(db.records).toHaveLength(0);
  });
});
