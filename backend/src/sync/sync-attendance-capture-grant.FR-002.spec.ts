import { generateKeyPairSync } from 'node:crypto';
import { Test } from '@nestjs/testing';
import { sign } from 'jsonwebtoken';
import request = require('supertest');
import { SupabaseStrategy } from '../auth/supabase.strategy';
import { ErrorCode } from '../common/errors/error-codes';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { OfflineRecoveryAdmissionGuard } from '../offline/offline-recovery.helper';
import { PrismaService } from '../prisma/prisma.service';
import { SyncOperationStatusService } from './sync-operation-status.service';
import { SyncUpsertService } from './sync-upsert.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationBatchService } from './sync-operation-batch.service';
import { SyncOperationController } from './sync-operation.controller';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { semanticDigest } from './sync-operation-digest.helper';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import { AttendanceRecordsService } from '../attendance/attendance-records.service';
import { AttendanceService } from '../attendance/attendance.service';
import { AttendanceWriteController } from '../attendance/attendance-write.controller';
import { AttendanceController } from '../attendance/attendance.controller';

/**
 * Feature 01 FR-002 (BP-ATTENDANCE-CAPTURE-001): "The platform MUST let the
 * assigned teacher deliberately assign one enabled attendance status to one
 * roster learner while retaining local intent and provenance"; Write scope:
 * "a role label or rank (`teacher`, `hod`, `exam_officer`, `principal`)
 * grants none". Feature 01 line 304: the legacy `/attendance/**` routes "are
 * not extended with these semantics", so they get the same grant in front
 * and are not a second, weaker door.
 *
 * Paths: direct (POST /attendance/records, DELETE /attendance/records/:id),
 * sync single (POST /sync/intents) and sync batch (POST /sync/intents/batch),
 * attendance_records.upsert and .delete. Each refuses: no grant, a role label
 * only, another class's teacher, a grant in the sibling school, a grant in
 * another tenant, a revoked grant replayed, an impersonated request; and a
 * target in the sibling school or another tenant. The teacher who holds the
 * grant and homerooms the class is admitted online and by an in-order offline
 * replay, with the idempotency and conflict answers unchanged.
 *
 * The fake database applies every where-predicate it is given (tenant,
 * principal, role, status, effective window, revocation, school, assignment)
 * and rolls a refused transaction back.
 */
type Row = Record<string, unknown>;

function matches(row: unknown, where: Row): boolean {
  if (!row || typeof row !== 'object') return false;
  const r = row as Row;
  return Object.entries(where).every(([key, want]) => {
    if (key === 'AND') return (want as Row[]).every((w) => matches(r, w));
    if (key === 'OR') return (want as Row[]).some((w) => matches(r, w));
    const have = r[key];
    if (want === null) return have === null || have === undefined;
    if (want === undefined) return true;
    if (typeof want !== 'object' || want instanceof Date) {
      if (want instanceof Date && have instanceof Date) {
        return want.getTime() === have.getTime();
      }
      return have === want;
    }
    const ops = want as Row;
    if ('is' in ops) return matches(have, ops.is as Row);
    const time = (v: unknown) => (v instanceof Date ? v.getTime() : v);
    const known = ['in', 'lte', 'gte', 'gt', 'not'];
    if (!Object.keys(ops).some((k) => known.includes(k)))
      return matches(have, ops);
    if ('in' in ops && !(ops.in as unknown[]).includes(have)) return false;
    if ('not' in ops) {
      const not = ops.not;
      if (not === null) return have !== null && have !== undefined;
      if (have === not) return false;
    }
    if (have === null || have === undefined)
      return !('lte' in ops || 'gte' in ops || 'gt' in ops);
    const h = time(have) as number;
    if ('lte' in ops && !(h <= (time(ops.lte) as number))) return false;
    if ('gte' in ops && !(h >= (time(ops.gte) as number))) return false;
    if ('gt' in ops && !(h > (time(ops.gt) as number))) return false;
    return true;
  });
}

function model(rows: Row[]) {
  const pick = (args: { where?: Row; take?: number } = {}) =>
    rows
      .filter((r) => matches(r, args.where ?? {}))
      .slice(0, args.take ?? rows.length);
  return {
    rows,
    findMany: jest.fn((args?: { where?: Row; take?: number }) =>
      Promise.resolve(pick(args).map((r) => ({ ...r }))),
    ),
    findFirst: jest.fn((args?: { where?: Row; include?: Row }) => {
      const hit = pick({ ...args, take: 1 })[0];
      if (!hit) return Promise.resolve(null);
      return Promise.resolve(
        args?.include?.attendance_entries
          ? { ...hit, attendance_entries: [] }
          : { ...hit },
      );
    }),
    findUnique: jest.fn((args?: { where?: Row }) =>
      Promise.resolve(pick({ ...args, take: 1 })[0] ?? null),
    ),
    count: jest.fn((args?: { where?: Row }) =>
      Promise.resolve(pick(args).length),
    ),
    create: jest.fn(({ data }: { data: Row }) => {
      const row = { updated_at: new Date(), ...data };
      rows.push(row);
      return Promise.resolve({ ...row });
    }),
    createMany: jest.fn(({ data }: { data: Row[] }) => {
      const fresh = data.filter(
        (d) => !rows.some((r) => r.intent_id && r.intent_id === d.intent_id),
      );
      rows.push(...fresh.map((d) => ({ ...d })));
      return Promise.resolve({ count: fresh.length });
    }),
    updateMany: jest.fn(({ where, data }: { where: Row; data: Row }) => {
      const hit = pick({ where });
      for (const row of hit) Object.assign(row, data);
      return Promise.resolve({ count: hit.length });
    }),
    updateManyAndReturn: jest.fn(
      ({ where, data }: { where: Row; data: Row }) => {
        const hit = pick({ where });
        for (const row of hit) Object.assign(row, data);
        return Promise.resolve(hit.map((r) => ({ ...r })));
      },
    ),
    deleteMany: jest.fn(({ where }: { where: Row }) => {
      const hit = pick({ where });
      for (const row of hit) rows.splice(rows.indexOf(row), 1);
      return Promise.resolve({ count: hit.length });
    }),
  };
}

const T = 'tenant-A';
const T2 = 'tenant-B';
const past = new Date(Date.now() - 30 * 86_400_000);
const DAY = '2026-08-14';
const DAY_2 = '2026-08-17';

const ID = {
  clsA1: 'c0000000-0000-4000-8000-0000000000a1',
  clsA2: 'c0000000-0000-4000-8000-0000000000a2',
  clsB: 'c0000000-0000-4000-8000-0000000000b1',
  clsT: 'c0000000-0000-4000-8000-0000000000f1',
  existing: 'd0000000-0000-4000-8000-000000000001',
  fresh: 'd0000000-0000-4000-8000-000000000002',
  fresh2: 'd0000000-0000-4000-8000-000000000003',
};

/** Teacher grant in school A; homeroom of class A1. The legitimate writer. */
const TEACHER = 'u-teacher';
/** principal/admin role rows in school A, no grant (label only). */
const LABEL = 'u-label';
/** Teacher row in school A, teaches A1, no grant. */
const NO_GRANT = 'u-no-grant';
/** Grant in school A, but teaches class A2 only. */
const OTHER_CLASS = 'u-other-class';
/** Teaches A1, grant in the sibling school B only. */
const SIBLING = 'u-sibling';
/** Teaches A1, grant in another tenant only. */
const FOREIGN = 'u-foreign';
/** Teaches A1; the school A grant was revoked after the intent was captured. */
const REVOKED = 'u-revoked';

function grant(principal: string, org: string, tenant = T): Row {
  return {
    id: `grant-${principal}-${org}`,
    tenant_id: tenant,
    scope_kind: 'SCHOOL',
    principal_id: principal,
    role: 'teacher',
    status: 'ACTIVE',
    effective_from: past,
    effective_to: null,
    organization_id: org,
  };
}

function world() {
  const school = (id: string, tenant: string) => ({
    id,
    tenant_id: tenant,
    type: 'school',
    is_active: true,
    archived_at: null,
  });
  const cls = (id: string, org: string, homeroom: string | null, t = T) => ({
    id,
    tenant_id: t,
    organization_id: org,
    class_teacher_id: homeroom,
  });
  const roleRow = (user: string, role: string, org: string) => ({
    tenant_id: T,
    user_id: user,
    role,
    organization_id: org,
  });
  const teaches = (teacher: string, classId: string) => ({
    tenant_id: T,
    teacher_id: teacher,
    class_sections: { class_id: classId, tenant_id: T },
  });
  const register = {
    id: ID.existing,
    tenant_id: T,
    class_id: ID.clsA1,
    organization_id: 'org-A',
    classes: { organization_id: 'org-A' },
    date: new Date(`${DAY}T00:00:00.000Z`),
    status: 'draft',
    notes: null,
    updated_at: new Date(Date.now() - 86_400_000),
  };
  const db = {
    organizations: model([
      school('org-A', T),
      school('org-B', T),
      school('org-X', T2),
    ]),
    access_grants: model([
      grant(TEACHER, 'org-A'),
      grant(OTHER_CLASS, 'org-A'),
      grant(SIBLING, 'org-B'),
      grant(FOREIGN, 'org-X', T2),
      grant(REVOKED, 'org-A'),
    ]),
    access_grant_revocations: model([
      { tenant_id: T, grant_id: `grant-${REVOKED}-org-A` },
    ]),
    user_roles: model([
      roleRow(TEACHER, 'teacher', 'org-A'),
      roleRow(TEACHER, 'teacher', 'org-B'),
      roleRow(LABEL, 'principal', 'org-A'),
      roleRow(LABEL, 'admin', 'org-A'),
      roleRow(NO_GRANT, 'teacher', 'org-A'),
      roleRow(OTHER_CLASS, 'teacher', 'org-A'),
      roleRow(SIBLING, 'teacher', 'org-A'),
      roleRow(FOREIGN, 'teacher', 'org-A'),
      roleRow(REVOKED, 'teacher', 'org-A'),
    ]),
    staff: model([
      { id: 'st-teacher', tenant_id: T, user_id: TEACHER, deleted_at: null },
    ]),
    classes: model([
      cls(ID.clsA1, 'org-A', 'st-teacher'),
      cls(ID.clsA2, 'org-A', null),
      cls(ID.clsB, 'org-B', 'st-teacher'),
      cls(ID.clsT, 'org-X', null, T2),
    ]),
    class_sections: model([]),
    class_subjects: model([
      teaches(NO_GRANT, ID.clsA1),
      teaches(OTHER_CLASS, ID.clsA2),
      teaches(SIBLING, ID.clsA1),
      teaches(FOREIGN, ID.clsA1),
      teaches(REVOKED, ID.clsA1),
    ]),
    attendance_records: model([register]),
    attendance_entries: model([]),
    profiles: model([
      ...[TEACHER, LABEL, NO_GRANT, OTHER_CLASS, SIBLING, FOREIGN, REVOKED].map(
        (id) => ({ id, tenant_id: T }),
      ),
    ]),
    tenants: model([{ id: T, timezone: 'UTC' }]),
    tenant_lifecycle_transitions: model([]),
    sync_operation_intents: model([]),
    audit_logs: model([]),
  };
  const prisma = withOperationDefaults(db, db.user_roles.rows);
  const stores = Object.values(db);
  prisma.$transaction.mockImplementation(
    async (work: (tx: unknown) => Promise<unknown>) => {
      const snapshot = stores.map((m) => m.rows.map((r) => ({ ...r })));
      try {
        return await work(prisma);
      } catch (err) {
        stores.forEach((m, i) =>
          m.rows.splice(0, m.rows.length, ...snapshot[i]),
        );
        throw err;
      }
    },
  );
  const audit = { log: jest.fn() };
  const helper = { softDeleteSafe: jest.fn() };
  const operations = new SyncOperationService(
    helper as never,
    new SyncUpsertService(prisma, audit as never),
    new SyncDeleteAuthzService(prisma),
    prisma,
  );
  const sync = new SyncOperationController(
    operations,
    new SyncOperationBatchService(operations),
    {} as never,
  );
  const facade = new AttendanceService(
    new AttendanceRecordsService(prisma),
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  );
  return {
    db,
    prisma,
    facade,
    operations,
    helper,
    sync,
    direct: new AttendanceWriteController(facade),
    records: new AttendanceController(facade),
    revoke(principal: string) {
      db.access_grant_revocations.rows.push({
        tenant_id: T,
        grant_id: `grant-${principal}-org-A`,
      });
    },
  };
}

let seq = 0;
const key = (n: number) => ['intent', 'capture', String(n)].join('-');

function payload(over: Row = {}): Row {
  return {
    id: ID.fresh,
    class_id: ID.clsA1,
    date: DAY_2,
    status: 'submitted',
    ...over,
  };
}

function upsert(
  body: Row,
  extra: Partial<SyncOperationRecordDto> = {},
): SyncOperationRecordDto {
  seq += 1;
  const recordId = String(body.id);
  return {
    operation_id: 'attendance_records.upsert',
    intent_id: `60000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
    idempotency_key: key(seq),
    semantic_digest: semanticDigest(
      'attendance_records.upsert',
      recordId,
      body,
    ),
    sequence: seq,
    dependencies: [],
    record_id: recordId,
    payload: body,
    ...extra,
  } as never;
}

function del(recordId: string): SyncOperationRecordDto {
  seq += 1;
  return {
    operation_id: 'attendance_records.delete',
    intent_id: `60000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
    idempotency_key: key(seq),
    semantic_digest: semanticDigest('attendance_records.delete', recordId, {}),
    sequence: seq,
    dependencies: [],
    record_id: recordId,
  } as never;
}

function req(user: string, roles: string[], extra: Row = {}) {
  return {
    user: { sub: user, tenant_id: T, ...extra },
    userRoles: roles,
  } as never;
}

async function outcome(work: Promise<unknown>): Promise<unknown> {
  return work.then(
    () => 'admitted',
    (e: unknown) => e,
  );
}

function expectRefused(error: unknown) {
  expect(error).not.toBe('admitted');
  const status = (error as { getStatus: () => number }).getStatus();
  expect([403, 404]).toContain(status);
  const body = JSON.stringify(
    (error as { getResponse: () => unknown }).getResponse(),
  );
  expect(body).not.toMatch(/u-|org-|tenant-|grant-|c0000000|d0000000/);
}

/**
 * A class of another tenant is answered on the sync path by the existing
 * tenant FK guard (SYNC.DEPENDENCY_MISSING, batch PENDING, naming only the id
 * the caller sent) once the caller's own grant has been read; every other
 * case is a 403/404 that names nothing.
 */
function expectRefusedFor(classId: string, error: unknown) {
  if (classId !== ID.clsT) return expectRefused(error);
  expect(error).toMatchObject({ code: ErrorCode.SYNC_DEPENDENCY_MISSING });
  expect(JSON.stringify(error)).not.toMatch(/u-|org-|tenant-|grant-/);
}

const IMPERSONATED = { actorSub: 'u-support', impersonationSessionId: 's-1' };

/** [case, user, roles, class written, request extras] */
const CASES: Array<[string, string, string[], string, Row]> = [
  ['no grant (teacher row, assigned)', NO_GRANT, ['teacher'], ID.clsA1, {}],
  [
    'a role label only (principal/admin rows, no grant)',
    LABEL,
    ['principal', 'admin'],
    ID.clsA1,
    {},
  ],
  ["another class's teacher", OTHER_CLASS, ['teacher'], ID.clsA1, {}],
  ['a grant in the sibling school', SIBLING, ['teacher'], ID.clsA1, {}],
  ['a grant in another tenant', FOREIGN, ['teacher'], ID.clsA1, {}],
  ['a revoked grant replayed', REVOKED, ['teacher'], ID.clsA1, {}],
  [
    'the grant holder naming a sibling-school class',
    TEACHER,
    ['teacher'],
    ID.clsB,
    {},
  ],
  [
    'the grant holder naming another tenant’s class',
    TEACHER,
    ['teacher'],
    ID.clsT,
    {},
  ],
  ['an impersonated request', TEACHER, ['teacher'], ID.clsA1, IMPERSONATED],
];

function untouched(db: ReturnType<typeof world>['db']) {
  expect(db.attendance_records.rows).toHaveLength(1);
  expect(db.attendance_records.rows[0]).toMatchObject({
    id: ID.existing,
    status: 'draft',
  });
  expect(db.sync_operation_intents.rows).toHaveLength(0);
}

describe('FR-002 BP-ATTENDANCE-CAPTURE-001: direct legacy routes', () => {
  it.each(CASES)(
    'POST /attendance/records refuses %s with no register written',
    async (_, user, roles, classId, extra) => {
      const { direct, db } = world();
      expectRefused(
        await outcome(
          Promise.resolve().then(() =>
            direct.createRecord(req(user, roles, extra), {
              class_id: classId,
              date: DAY_2,
            } as never),
          ),
        ),
      );
      untouched(db);
    },
  );

  it.each(CASES.filter(([, , , classId]) => classId === ID.clsA1))(
    'DELETE /attendance/records/:id refuses %s and keeps the register',
    async (_, user, roles, __, extra) => {
      const { records, db } = world();
      expectRefused(
        await outcome(
          Promise.resolve().then(() =>
            records.removeRecord(ID.existing, req(user, roles, extra)),
          ),
        ),
      );
      untouched(db);
    },
  );

  it('refuses a caller with no grant before reading any class or register (same answer for every id)', async () => {
    const { direct, records, db } = world();
    const onMissing = await outcome(
      records.removeRecord(ID.fresh, req(NO_GRANT, ['teacher'])),
    );
    const onExisting = await outcome(
      records.removeRecord(ID.existing, req(NO_GRANT, ['teacher'])),
    );
    expect(JSON.stringify(onMissing)).toBe(JSON.stringify(onExisting));
    expect((onExisting as { getStatus: () => number }).getStatus()).toBe(403);
    db.classes.findFirst.mockClear();
    expectRefused(
      await outcome(
        direct.createRecord(req(LABEL, ['admin']), {
          class_id: ID.clsA1,
          date: DAY_2,
        } as never),
      ),
    );
    expect(db.classes.findFirst).not.toHaveBeenCalled();
  });

  it('admits the teacher who holds the grant and homerooms the class: create, then delete', async () => {
    const { direct, records, db } = world();
    const created = (await direct.createRecord(req(TEACHER, ['teacher']), {
      class_id: ID.clsA1,
      date: DAY_2,
    } as never)) as Row;
    expect(created).toMatchObject({
      class_id: ID.clsA1,
      tenant_id: T,
      organization_id: 'org-A',
      marked_by: TEACHER,
    });
    expect(db.attendance_records.rows).toHaveLength(2);
    await expect(
      records.removeRecord(ID.existing, req(TEACHER, ['teacher'])),
    ).resolves.toEqual({ count: 1 });
    expect(db.attendance_records.rows.map((r) => r.id)).not.toContain(
      ID.existing,
    );
  });
});

describe('FR-002 BP-ATTENDANCE-CAPTURE-001: POST /sync/intents and /sync/intents/batch', () => {
  it.each(CASES)(
    'single upsert refuses %s with no register or intent written',
    async (_, user, roles, classId, extra) => {
      const { sync, db } = world();
      expectRefusedFor(
        classId,
        await outcome(
          sync.submit(
            req(user, roles, extra),
            upsert(payload({ class_id: classId })),
          ),
        ),
      );
      untouched(db);
    },
  );

  it.each(CASES.filter(([, , , classId]) => classId === ID.clsA1))(
    'single delete refuses %s with no effect',
    async (_, user, roles, __, extra) => {
      const { sync, db, helper } = world();
      expectRefused(
        await outcome(sync.submit(req(user, roles, extra), del(ID.existing))),
      );
      expect(helper.softDeleteSafe).not.toHaveBeenCalled();
      untouched(db);
    },
  );

  it.each(CASES)(
    'batch refuses %s per item, typed, with no effect',
    async (_, user, roles, classId, extra) => {
      const { sync, db, helper } = world();
      // The delete targets class A1's register, so it rides along only for
      // the callers refused on class A1.
      const items = [upsert(payload({ class_id: classId }))];
      if (classId === ID.clsA1) items.push(del(ID.existing));
      const out = await sync.submitBatch(req(user, roles, extra), { items });
      expect(out).toHaveLength(items.length);
      for (const item of out) {
        expect(
          classId === ID.clsT ? ['PENDING'] : ['UNAUTHORIZED', 'REJECTED'],
        ).toContain(item.status);
      }
      expect(JSON.stringify(out)).not.toMatch(/u-|org-|tenant-|grant-/);
      expect(helper.softDeleteSafe).not.toHaveBeenCalled();
      untouched(db);
    },
  );

  it('a caller with no grant is refused before any target read, identically for an existing and a fresh id', async () => {
    const { sync, db } = world();
    db.attendance_records.findFirst.mockClear();
    db.classes.findFirst.mockClear();
    const onExisting = await outcome(
      sync.submit(
        req(LABEL, ['admin']),
        upsert(payload({ id: ID.existing, class_id: ID.clsA1, date: DAY })),
      ),
    );
    const onFresh = await outcome(
      sync.submit(req(LABEL, ['admin']), upsert(payload())),
    );
    expect(JSON.stringify(onExisting)).toBe(JSON.stringify(onFresh));
    expect((onFresh as { getStatus: () => number }).getStatus()).toBe(403);
    expect(db.attendance_records.findFirst).not.toHaveBeenCalled();
    expect(db.classes.findFirst).not.toHaveBeenCalled();
  });

  it('the legitimate teacher is admitted online; the same intent replayed answers once with one register', async () => {
    const { sync, db } = world();
    const first = upsert(payload());
    await expect(
      sync.submit(req(TEACHER, ['teacher']), first),
    ).resolves.toMatchObject({ success: true, created: true });
    await expect(
      sync.submit(req(TEACHER, ['teacher']), first),
    ).resolves.toEqual({ success: true });
    expect(db.attendance_records.rows).toHaveLength(2);
    expect(
      db.attendance_records.rows.find((r) => r.id === ID.fresh),
    ).toMatchObject({ class_id: ID.clsA1, marked_by: TEACHER });
    expect(db.sync_operation_intents.rows).toHaveLength(1);
  });

  it('an offline queue replayed in order is admitted item by item; its replay adds nothing; a stale base stays a conflict', async () => {
    const { sync, db } = world();
    const create = upsert(payload({ id: ID.fresh2, date: DAY_2 }));
    const edit = upsert(
      payload({
        id: ID.existing,
        class_id: ID.clsA1,
        date: DAY,
        notes: 'edited offline',
      }),
      {
        base_version: String(
          (db.attendance_records.rows[0].updated_at as Date).toISOString(),
        ),
        dependencies: [create.intent_id],
      },
    );
    const queue = [create, edit];
    const out = await sync.submitBatch(req(TEACHER, ['teacher']), {
      items: queue,
    });
    expect(out.map((r) => r.status)).toEqual(['COMMITTED', 'COMMITTED']);
    expect(db.attendance_records.rows).toHaveLength(2);
    expect(
      db.attendance_records.rows.find((r) => r.id === ID.existing),
    ).toMatchObject({ notes: 'edited offline' });
    const replay = await sync.submitBatch(req(TEACHER, ['teacher']), {
      items: queue,
    });
    expect(replay.map((r) => r.status)).toEqual(['COMMITTED', 'COMMITTED']);
    expect(db.attendance_records.rows).toHaveLength(2);
    expect(db.sync_operation_intents.rows).toHaveLength(2);
    const stale = await sync.submitBatch(req(TEACHER, ['teacher']), {
      items: [
        upsert(
          payload({
            id: ID.existing,
            class_id: ID.clsA1,
            date: DAY,
            notes: 'older device',
          }),
          { base_version: past.toISOString() },
        ),
      ],
    });
    expect(stale.map((r) => r.status)).toEqual(['CONFLICTED']);
    expect(
      db.attendance_records.rows.find((r) => r.id === ID.existing),
    ).toMatchObject({ notes: 'edited offline' });
  });

  it('an intent recorded under the grant and replayed after its revocation is refused UNAUTHORIZED, never applied or dropped', async () => {
    const { sync, db, revoke } = world();
    const online = upsert(payload());
    await expect(
      sync.submit(req(TEACHER, ['teacher']), online),
    ).resolves.toMatchObject({ success: true });
    // Captured offline while the grant held; the grant is revoked before sync.
    const queued = upsert(payload({ id: ID.fresh2, date: DAY }));
    revoke(TEACHER);
    const single = await outcome(
      sync.submit(req(TEACHER, ['teacher']), queued),
    );
    expectRefused(single);
    expect((single as { getStatus: () => number }).getStatus()).toBe(403);
    const out = await sync.submitBatch(req(TEACHER, ['teacher']), {
      items: [queued],
    });
    expect(out).toEqual([
      expect.objectContaining({
        intent_id: queued.intent_id,
        status: 'UNAUTHORIZED',
      }),
    ]);
    expect(db.attendance_records.rows.map((r) => r.id)).not.toContain(
      ID.fresh2,
    );
    expect(db.sync_operation_intents.rows.map((r) => r.intent_id)).toEqual([
      online.intent_id,
    ]);
  });

  it('an impersonated teacher writes nothing: OPERATION.NOT_PERMITTED, single and batch', async () => {
    const { sync, db } = world();
    const r = req(TEACHER, ['teacher'], IMPERSONATED);
    await expect(sync.submit(r, upsert(payload()))).rejects.toMatchObject({
      code: ErrorCode.OPERATION_NOT_PERMITTED,
    });
    const out = await sync.submitBatch(r, { items: [upsert(payload())] });
    expect(out).toEqual([
      expect.objectContaining({
        status: 'UNAUTHORIZED',
        code: ErrorCode.OPERATION_NOT_PERMITTED,
      }),
    ]);
    untouched(db);
  });
});

/**
 * Feature 31 FR-002: "A teacher acting after assignment expiry ... MUST be
 * denied". The holder has the label row and the capture grant, and is linked to
 * class A1 by a subject assignment only. Both write paths run over HTTP with
 * the real sign-in and role guards. The one guard admitted by the test is the
 * release-profile gate of the sync routes, which the current profile closes.
 */
describe('BP-ACADEMIC-ASSIGNMENT-001 FR-002: an ended subject assignment writes nothing', () => {
  const SUBJECT_TEACHER = 'u-subject';
  const ISSUER_URL = 'https://ended-assignment-spec.supabase.co';
  const signing = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const jwk = {
    ...signing.publicKey.export({ format: 'jwk' }),
    kid: 'ended',
    alg: 'ES256',
  };
  const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
  const yesterday = new Date(today.getTime() - 86_400_000);

  const saved = { ...process.env };
  beforeAll(() => {
    process.env.SUPABASE_URL = ISSUER_URL;
    delete process.env.SUPABASE_JWT_SECRET;
    jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(
        async () => new Response(JSON.stringify({ keys: [jwk] })),
      );
  });
  afterAll(() => {
    process.env = { ...saved };
    jest.restoreAllMocks();
  });

  async function send(
    effectiveTo: Date | null,
    path: string,
    body: object,
    zone = 'UTC',
  ) {
    const { db, prisma, facade, operations } = world();
    Object.assign(db.tenants.rows[0], { timezone: zone });
    db.access_grants.rows.push({
      ...grant(SUBJECT_TEACHER, 'org-A'),
      // Current at the fixed instants of the zone cases too.
      effective_from: new Date('2026-01-01T00:00:00Z'),
    });
    db.user_roles.rows.push({
      tenant_id: T,
      user_id: SUBJECT_TEACHER,
      role: 'teacher',
      organization_id: 'org-A',
    });
    db.profiles.rows.push({ id: SUBJECT_TEACHER, tenant_id: T });
    db.class_subjects.rows.push({
      tenant_id: T,
      teacher_id: SUBJECT_TEACHER,
      class_sections: { class_id: ID.clsA1, tenant_id: T },
      effective_to: effectiveTo,
    });
    Object.assign(db.tenants.rows[0], { status: 'active', is_active: true });
    // What sign-in reads about an ordinary live account.
    Object.assign(prisma, {
      public_users: {
        findFirst: jest.fn(async () => ({
          status: 'active',
          deleted_at: null,
          tenant_id: T,
        })),
      },
      user_sessions: {
        findFirst: jest.fn(async () => null),
        findMany: jest.fn(async () => []),
        upsert: jest.fn(async () => ({})),
        create: jest.fn(async () => ({})),
        updateMany: jest.fn(async () => ({ count: 0 })),
      },
      tenant_security_settings: {
        findUnique: jest.fn(async () => ({ require_mfa: false })),
      },
      user_mfa: { findFirst: jest.fn(async () => null) },
      $queryRaw: jest.fn(async () => []),
    });
    const module = await Test.createTestingModule({
      controllers: [AttendanceWriteController, SyncOperationController],
      providers: [
        SupabaseStrategy,
        { provide: PrismaService, useValue: prisma },
        { provide: AttendanceService, useValue: facade },
        { provide: SyncOperationService, useValue: operations },
        {
          provide: SyncOperationBatchService,
          useValue: new SyncOperationBatchService(operations),
        },
        { provide: SyncOperationStatusService, useValue: {} },
      ],
    })
      .overrideGuard(OfflineRecoveryAdmissionGuard)
      .useValue({ canActivate: () => true })
      .compile();
    const app = module.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
    try {
      const token = sign(
        { sub: SUBJECT_TEACHER, session_id: 's-1', role: 'authenticated' },
        signing.privateKey,
        {
          algorithm: 'ES256',
          keyid: 'ended',
          issuer: `${ISSUER_URL}/auth/v1`,
          audience: 'authenticated',
          expiresIn: 600,
        },
      );
      const response = await request(app.getHttpServer())
        .post(path)
        .set('Authorization', `Bearer ${token}`)
        .send(body);
      return { response, db };
    } finally {
      await app.close();
    }
  }

  const register = () => ({ class_id: ID.clsA1, date: DAY_2 });

  it.each([
    ['ends today', today],
    ['has no end', null],
  ])(
    'BP-ACADEMIC-ASSIGNMENT-001 FR-002: admits the legacy and the sync write while the assignment %s',
    async (_name, end) => {
      const legacy = await send(end, '/attendance/records', register());
      expect(legacy.response.status).toBe(201);
      expect(legacy.db.attendance_records.rows).toHaveLength(2);
      const sync = await send(end, '/sync/intents', upsert(payload()));
      expect(sync.response.status).toBe(201);
      expect(sync.db.attendance_records.rows).toHaveLength(2);
    },
  );

  it('BP-ACADEMIC-ASSIGNMENT-001 FR-002: POST /attendance/records refuses it the day after the end', async () => {
    const { response, db } = await send(
      yesterday,
      '/attendance/records',
      register(),
    );
    expect(response.status).toBe(403);
    untouched(db);
  });

  it('BP-ACADEMIC-ASSIGNMENT-001 FR-002: POST /sync/intents refuses it the day after the end', async () => {
    const { response, db } = await send(
      yesterday,
      '/sync/intents',
      upsert(payload()),
    );
    expect(response.status).toBe(403);
    untouched(db);
  });

  // The assignment ends on 2026-03-10. At each instant the school's calendar
  // day and the UTC day differ, so only the school's day answers both.
  it.each([
    ['its last day in Los Angeles, the day after in UTC', 'America/Los_Angeles', '2026-03-11T02:00:00Z', 201],
    ['the day after in Nairobi, its last day in UTC', 'Africa/Nairobi', '2026-03-10T22:00:00Z', 403],
  ])(
    'BP-ACADEMIC-ASSIGNMENT-001 FR-002: both writes answer by the school day: %s',
    async (_name, zone, instant, status) => {
      // Only the clock is faked; the server's timers run as they are.
      jest.useFakeTimers({
        now: new Date(instant),
        doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask', 'hrtime', 'performance'],
      });
      try {
        const end = new Date('2026-03-10T00:00:00Z');
        const day = '2026-03-09';
        const legacy = await send(end, '/attendance/records', { class_id: ID.clsA1, date: day }, zone);
        expect(legacy.response.status).toBe(status);
        const sync = await send(end, '/sync/intents', upsert(payload({ date: day })), zone);
        expect(sync.response.status).toBe(status);
      } finally {
        jest.useRealTimers();
      }
    },
  );

  it('BP-ACADEMIC-ASSIGNMENT-001 FR-002: POST /sync/intents/batch refuses it per item', async () => {
    const { response, db } = await send(yesterday, '/sync/intents/batch', {
      items: [upsert(payload())],
    });
    expect(JSON.stringify(response.body)).toMatch(/UNAUTHORIZED|REJECTED/);
    untouched(db);
  });
});
