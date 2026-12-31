/**
 * Feature 57 FR-032 (features/feature-57-api-sync.md): every 409 SYNC.CONFLICT
 * of the /sync/record routes names the stored server conflict as
 * details.conflict_id, on the wire, beside the server version; a sync delete of
 * an existing record follows the update rule.
 *
 * The controllers, services, runners and the global error filter are real, over
 * an in-memory store that applies the predicates they send. The release
 * admission is switched on (the compiled profile denies every route) and the
 * grade grant and ownership narrowing are stand-ins that admit.
 */
import {
  capturingTeacher,
  ORGANIZATION_1_TEACHER_CAPTURE,
} from '../attendance/attendance-capture-grant.spec-helper';
import { filterException } from '../common/filters/error-envelope.fixture';
import {
  pinClock,
  restoreClock,
} from '../common/testing/fixed-clock.spec-helper';
import { timestampMatchesVersion } from '../common/timestamp-version';
import type { SecurityCapabilityGrantSource } from '../security-ops/security-operations-capability.guard';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { SyncPushRecordDto } from './dto/sync-push-record.dto';
import { SyncConflictResolutionService } from './sync-conflict-resolution.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncHelperService } from './sync-helper.service';
import * as admission from './sync-offline-admission.helper';
import type { SyncOperationId } from './sync-operation-catalogue';
import { semanticDigest } from './sync-operation-digest.helper';
import { SyncOperationService } from './sync-operation.service';
import { SyncRecordController } from './sync-record.controller';
import { SyncUpsertService } from './sync-upsert.service';

jest.mock('../grades/grades-write-authority.helper', () => ({
  ...jest.requireActual('../grades/grades-write-authority.helper'),
  assertGradeDraftsAuthorable: jest.fn(() => Promise.resolve()),
  assertGradeDraftEditable: jest.fn(() => Promise.resolve()),
}));
jest.mock('../grades/grades-ownership.service', () => ({
  GradesOwnershipService: jest.fn(() => ({
    assertCanImport: jest.fn(() => Promise.resolve()),
    assertCanMutate: jest.fn(() => Promise.resolve()),
  })),
}));

type Row = Record<string, unknown>;

const id = (n: number) =>
  `a0000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ID = {
  record: id(1),
  fresh: id(2),
  class: id(3),
  student: id(4),
  subject: id(5),
  assessment: id(6),
  section: id(7),
  term: id(8),
};
const TENANT = 'tenant-1';
const USER = 'user-1';
const SCHOOL = 'organization-1';
const DAY = '2026-06-02';
const SERVER = new Date('2026-06-03T10:00:00.000Z');
const CURRENT = SERVER.toISOString();
const STALE = '2026-06-03T09:00:00.000Z';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function satisfies(have: unknown, want: unknown): boolean {
  if (want instanceof Date) {
    return have instanceof Date && have.getTime() === want.getTime();
  }
  if (want === null) return have === null || have === undefined;
  if (typeof want !== 'object') return have === want;
  if ('not' in want) return have !== want.not;
  if ('gte' in want && 'lt' in want) {
    const { gte, lt } = want;
    return (
      have instanceof Date &&
      gte instanceof Date &&
      lt instanceof Date &&
      timestampMatchesVersion(have, { gte, lt })
    );
  }
  return false;
}

/** One table: its rows, read and written through the caller's predicates. */
function table(rows: Row[]) {
  const hit = (where: Row) =>
    rows.filter((row) =>
      Object.entries(where).every(([key, want]) => satisfies(row[key], want)),
    );
  const patch = (where: Row, data: Row) => {
    const found = hit(where);
    for (const row of found) Object.assign(row, data);
    return found.map((row) => ({ ...row }));
  };
  return {
    rows,
    findFirst: jest.fn(({ where }: { where: Row }) => {
      const [row] = hit(where);
      return Promise.resolve(row ? { ...row } : null);
    }),
    create: jest.fn(({ data }: { data: Row }) => {
      const row = { created_at: new Date(), updated_at: new Date(), ...data };
      rows.push(row);
      return Promise.resolve({ ...row });
    }),
    update: jest.fn(({ where, data }: { where: Row; data: Row }) =>
      Promise.resolve(patch(where, data)[0]),
    ),
    updateManyAndReturn: jest.fn(({ where, data }: { where: Row; data: Row }) =>
      Promise.resolve(patch(where, data)),
    ),
  };
}

/** sync_conflicts with its UNIQUE (tenant_id, intent_id). */
function conflictTable() {
  const base = table([]);
  let next = 0;
  const findFirstOrThrow = jest.fn(async (args: { where: Row }) => {
    const row = await base.findFirst(args);
    if (!row) throw new Error('No conflict found');
    return row;
  });
  const createMany = jest.fn(({ data }: { data: Row[] }) => {
    for (const row of data) {
      const taken = base.rows.some(
        (r) => r.tenant_id === row.tenant_id && r.intent_id === row.intent_id,
      );
      next += taken ? 0 : 1;
      if (!taken) {
        base.rows.push({
          id: id(5000 + next),
          created_at: SERVER,
          server_version: null,
          ...row,
        });
      }
    }
    return Promise.resolve({ count: data.length });
  });
  return { ...base, findFirstOrThrow, createMany };
}

const storedRegister = (): Row => ({
  id: ID.record,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  class_id: ID.class,
  date: new Date(DAY),
  status: 'draft',
  notes: 'SERVER',
  updated_at: SERVER,
  attendance_entries: [],
  classes: { organization_id: SCHOOL },
});

const storedGrade = (): Row => ({
  id: ID.record,
  tenant_id: TENANT,
  student_id: ID.student,
  subject_id: ID.subject,
  assessment_id: ID.assessment,
  class_section_id: ID.section,
  term_id: ID.term,
  marks_obtained: 50,
  max_marks: 100,
  entered_by: USER,
  verified_at: null,
  deleted_at: null,
  withdrawn_at: null,
  updated_at: SERVER,
  class_sections: { classes: { organization_id: SCHOOL } },
});

const storedRound = (): Row => ({
  id: ID.record,
  tenant_id: TENANT,
  officer_id: USER,
  checkpoint: 'SERVER',
  status: 'clear',
  notes: null,
  updated_at: SERVER,
});

const ROLES_AT = (school: string) => [
  { role: 'teacher', organization_id: school },
  { role: 'security', organization_id: school },
];

function world() {
  const conflicts = conflictTable();
  const attendance = table([storedRegister()]);
  const db = {
    ...capturingTeacher(ORGANIZATION_1_TEACHER_CAPTURE),
    attendance_records: attendance,
    grades: table([storedGrade()]),
    security_rounds: table([storedRound()]),
    sync_conflicts: conflicts,
    sync_conflict_resolutions: table([]),
    tenant_lifecycle_transitions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    classes: {
      findFirst: jest.fn().mockResolvedValue({
        id: ID.class,
        class_teacher_id: USER,
        organization_id: SCHOOL,
      }),
    },
    class_sections: {
      findFirst: jest.fn().mockResolvedValue({
        id: ID.section,
        classes: { organization_id: SCHOOL },
      }),
      findMany: jest.fn().mockResolvedValue([{ id: ID.section }]),
    },
    students: {
      findFirst: jest.fn().mockResolvedValue({ id: ID.student }),
      findMany: jest.fn().mockResolvedValue([{ id: ID.student }]),
    },
    student_enrollments: {
      findMany: jest.fn().mockResolvedValue([
        {
          student_id: ID.student,
          class_section_id: ID.section,
          term_id: ID.term,
          class_sections: { class_id: ID.class },
        },
      ]),
    },
    assessments: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: ID.assessment, max_marks: 100 }),
      findMany: jest.fn().mockResolvedValue([
        {
          id: ID.assessment,
          subject_id: ID.subject,
          term_id: ID.term,
          class_section_id: ID.class,
        },
      ]),
    },
    subjects: { findFirst: jest.fn().mockResolvedValue({ id: ID.subject }) },
    terms: { findFirst: jest.fn().mockResolvedValue({ id: ID.term }) },
    profiles: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: SCHOOL }),
    },
    $queryRaw: jest.fn().mockResolvedValue([
      {
        id: ID.assessment,
        status: 'draft',
        max_marks: 100,
        max_marks_exact: '100.0000',
      },
    ]),
    // The only raw write these paths make: the attendance register DELETE.
    $executeRaw: jest.fn(() =>
      Promise.resolve(attendance.rows.splice(0).length),
    ),
  };
  const prisma = withOperationDefaults(db, ROLES_AT(SCHOOL));
  const grants: SecurityCapabilityGrantSource = {
    grantedCapabilities: () => Promise.resolve(['security.round.record']),
  };
  const audit = { log: jest.fn() };
  const helper = new SyncHelperService(prisma);
  const upsert = new SyncUpsertService(prisma, audit as never, grants);
  const deleteAuthz = new SyncDeleteAuthzService(prisma);
  const operations = new SyncOperationService(
    helper,
    upsert,
    deleteAuthz,
    prisma,
    grants,
  );
  const records = new SyncRecordController(helper, upsert, deleteAuthz);
  const resolutions = new SyncConflictResolutionService(
    prisma,
    helper,
    upsert,
    deleteAuthz,
  );
  return { db, prisma, records, operations, resolutions };
}
type World = ReturnType<typeof world>;

const req = (role: string) =>
  ({ user: { sub: USER, tenant_id: TENANT }, userRoles: [role] }) as never;

/** What the phone receives: status, code and details after the global filter. */
async function wire(work: Promise<unknown>) {
  const error: unknown = await work.then(
    () => {
      throw new Error('expected a refusal');
    },
    (err: unknown) => err,
  );
  const { status, body } = filterException(error);
  const { code, details } = body.error as { code: string; details: Row };
  return { status, code, details };
}

function post(w: World, tableName: string, role: string, body: Row) {
  return w.records.syncRecordCreate(
    req(role),
    { table: tableName },
    Object.assign(new SyncPushRecordDto(), body),
  );
}

let sequence = 0;
function submit(
  w: World,
  operationId: SyncOperationId,
  role: string,
  recordId: string,
  payload: Row,
  baseVersion?: string,
) {
  sequence += 1;
  const body = operationId.endsWith('.delete')
    ? {}
    : { id: recordId, ...payload };
  const dto = Object.assign(new SyncOperationRecordDto(), {
    operation_id: operationId,
    intent_id: id(1000 + sequence),
    idempotency_key: ['intent', 'conflict-id', String(sequence)].join('-'),
    semantic_digest: semanticDigest(operationId, recordId, body),
    sequence,
    dependencies: [],
    record_id: recordId,
    payload: body,
    ...(baseVersion ? { base_version: baseVersion } : {}),
  });
  return w.operations.submit(dto, USER, TENANT, [role]);
}

const KINDS = [
  {
    kind: 'attendance_records',
    role: 'teacher',
    body: {
      class_id: ID.class,
      date: DAY,
      status: 'submitted',
      notes: 'PHONE',
    },
    rows: (w: World) => w.db.attendance_records.rows,
  },
  {
    kind: 'grades',
    role: 'teacher',
    body: {
      student_id: ID.student,
      subject_id: ID.subject,
      assessment_id: ID.assessment,
      class_section_id: ID.section,
      term_id: ID.term,
      marks_obtained: 93,
      max_marks: 100,
    },
    rows: (w: World) => w.db.grades.rows,
  },
  {
    kind: 'security_rounds',
    role: 'security',
    body: { checkpoint: 'PHONE' },
    rows: (w: World) => w.db.security_rounds.rows,
  },
] as const;

const snapshot = (rows: Row[]) => rows.map((row) => ({ ...row }));

/** The actor now holds roles only in `school` (same user, same tenant). */
function actorMovesTo(w: World, school: string) {
  w.prisma.user_roles.findMany.mockResolvedValue(ROLES_AT(school));
}

function resolveDto() {
  return {
    resolution_version: 1,
    intent_id: id(9000),
    idempotency_key: ['resolve', 'conflict-id'].join('-'),
    action: 'APPLY_AUTHORED' as const,
  };
}

beforeEach(() => {
  pinClock(new Date('2026-06-10T00:00:00.000Z'));
  jest
    .spyOn(admission, 'assertSyncReplayAdmitted')
    .mockImplementation(() => undefined);
});
afterEach(() => {
  restoreClock();
  jest.restoreAllMocks();
});

describe.each(KINDS)('FR-032 $kind: the 409 names the server conflict', (k) => {
  const refused = (w: World, base?: string, recordId: string = ID.record) =>
    wire(
      post(w, k.kind, k.role, {
        id: recordId,
        ...k.body,
        ...(base ? { _base_updated_at: base } : {}),
      }),
    );

  it('record path, no base: conflict id and current version, record unchanged', async () => {
    const w = world();
    const before = snapshot(k.rows(w));

    const answer = await refused(w);

    expect(answer).toMatchObject({ status: 409, code: 'SYNC.CONFLICT' });
    expect(answer.details).toMatchObject({
      conflict_id: expect.stringMatching(UUID),
      server_id: ID.record,
      server_updated_at: CURRENT,
    });
    expect(k.rows(w)).toEqual(before);
  });

  it('record path: stored once, under the caller tenant and school', async () => {
    const w = world();

    const first = await refused(w);
    const retry = await refused(w);

    expect(w.db.sync_conflicts.rows).toEqual([
      expect.objectContaining({
        id: first.details.conflict_id,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        principal_id: USER,
        operation_id: `${k.kind}.upsert`,
        record_id: ID.record,
      }),
    ]);
    expect(retry.details.conflict_id).toBe(first.details.conflict_id);
  });

  it('record path: the same tenant and school reads it; another tenant or school cannot read or resolve it', async () => {
    const w = world();
    const conflictId = (await refused(w)).details.conflict_id as string;

    await expect(
      w.resolutions.get(conflictId, TENANT, USER),
    ).resolves.toMatchObject({ conflict_id: conflictId, state: 'OPEN' });
    await expect(
      w.resolutions.get(conflictId, 'tenant-2', USER),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      w.resolutions.resolve(conflictId, resolveDto(), USER, 'tenant-2', [
        k.role,
      ]),
    ).rejects.toMatchObject({ status: 404 });
    actorMovesTo(w, 'organization-2');
    await expect(
      w.resolutions.get(conflictId, TENANT, USER),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      w.resolutions.resolve(conflictId, resolveDto(), USER, TENANT, [k.role]),
    ).rejects.toMatchObject({ status: 404 });
    expect(w.db.sync_conflict_resolutions.rows).toEqual([]);
  });
});

describe.each(KINDS.slice(0, 2))('FR-032 $kind: stale base', (k) => {
  it('record path, stale base: conflict id and current version, record unchanged', async () => {
    const w = world();
    const before = snapshot(k.rows(w));

    const answer = await wire(
      post(w, k.kind, k.role, {
        id: ID.record,
        ...k.body,
        _base_updated_at: STALE,
      }),
    );

    expect(answer).toMatchObject({ status: 409, code: 'SYNC.CONFLICT' });
    expect(answer.details).toMatchObject({
      conflict_id: expect.stringMatching(UUID),
      server_updated_at: CURRENT,
    });
    expect(w.db.sync_conflicts.rows).toEqual([
      expect.objectContaining({ organization_id: SCHOOL }),
    ]);
    expect(k.rows(w)).toEqual(before);
  });

  it('POST /sync/intents, stale base: the conflict id reaches the wire', async () => {
    const w = world();

    const answer = await wire(
      submit(w, `${k.kind}.upsert`, k.role, ID.record, k.body, STALE),
    );

    expect(answer).toMatchObject({ status: 409, code: 'SYNC.CONFLICT' });
    expect(answer.details).toMatchObject({
      conflict_id: w.db.sync_conflicts.rows[0].id,
      server_updated_at: CURRENT,
    });
  });
});

describe('FR-032 security_rounds: stale base', () => {
  it('record path: no route edits a round, so the answer stays 403 and stores nothing', async () => {
    const w = world();

    const answer = await wire(
      post(w, 'security_rounds', 'security', {
        id: ID.record,
        checkpoint: 'PHONE',
        _base_updated_at: STALE,
      }),
    );

    expect(answer).toMatchObject({
      status: 403,
      code: 'OPERATION.NOT_PERMITTED',
    });
    expect(w.db.sync_conflicts.rows).toEqual([]);
  });

  it('POST /sync/intents: the conflict id reaches the wire and another school cannot read it', async () => {
    const w = world();

    const answer = await wire(
      submit(
        w,
        'security_rounds.upsert',
        'security',
        ID.record,
        { checkpoint: 'PHONE' },
        STALE,
      ),
    );

    expect(answer).toMatchObject({ status: 409, code: 'SYNC.CONFLICT' });
    const conflictId = answer.details.conflict_id as string;
    expect(conflictId).toBe(w.db.sync_conflicts.rows[0].id);
    actorMovesTo(w, 'organization-2');
    await expect(
      w.resolutions.get(conflictId, TENANT, USER),
    ).rejects.toMatchObject({ status: 404 });
  });
});

describe('FR-032 record path: keep mine', () => {
  it('APPLY_AUTHORED on the named conflict writes what the phone sent', async () => {
    const w = world();
    const [attendance] = KINDS;
    const conflictId = (
      await wire(
        post(w, attendance.kind, 'teacher', {
          id: ID.record,
          ...attendance.body,
        }),
      )
    ).details.conflict_id as string;

    await w.resolutions.resolve(conflictId, resolveDto(), USER, TENANT, [
      'teacher',
    ]);

    expect(w.db.attendance_records.rows[0]).toMatchObject({ notes: 'PHONE' });
  });
});

describe.each(KINDS.slice(0, 2))(
  'FR-032 $kind: keep mine on a natural-key conflict',
  (k) => {
    it('APPLY_AUTHORED writes on the server record the conflict names', async () => {
      const w = world();
      const answer = await wire(
        post(w, k.kind, k.role, { id: ID.fresh, ...k.body }),
      );
      expect(answer).toMatchObject({ status: 409, code: 'SYNC.CONFLICT' });

      await w.resolutions.resolve(
        answer.details.conflict_id as string,
        resolveDto(),
        USER,
        TENANT,
        [k.role],
      );

      expect(k.rows(w)).toHaveLength(1);
      expect(k.rows(w)[0]).toMatchObject({
        id: ID.record,
        ...(k.kind === 'grades' ? { marks_obtained: 93 } : { notes: 'PHONE' }),
      });
    });
  },
);

describe('FR-032 sync delete follows the update rule', () => {
  const remove = (w: World, base?: string, tableName = 'attendance_records') =>
    w.records.syncRecordDelete(
      req(tableName === 'attendance_records' ? 'teacher' : 'admin'),
      { table: tableName, id: ID.record },
      base ? { _base_updated_at: base } : {},
    );

  it.each([
    ['no base', undefined],
    ['a stale base', STALE],
  ])(
    'DELETE /sync/record with %s: 409 with conflict id and version, unchanged',
    async (_name, base) => {
      const w = world();
      const before = snapshot(w.db.attendance_records.rows);

      const answer = await wire(remove(w, base));

      expect(answer).toMatchObject({ status: 409, code: 'SYNC.CONFLICT' });
      expect(answer.details).toMatchObject({
        conflict_id: expect.stringMatching(UUID),
        server_id: ID.record,
        server_updated_at: CURRENT,
      });
      expect(w.db.sync_conflicts.rows).toEqual([
        expect.objectContaining({
          operation_id: 'attendance_records.delete',
          tenant_id: TENANT,
          organization_id: SCHOOL,
        }),
      ]);
      expect(w.db.attendance_records.rows).toEqual(before);
    },
  );

  it('DELETE /sync/record with the current base deletes', async () => {
    const w = world();

    await expect(remove(w, CURRENT)).resolves.toEqual({ success: true });
    expect(w.db.attendance_records.rows).toEqual([]);
    expect(w.db.sync_conflicts.rows).toEqual([]);
  });

  it('attendance_records.delete intent with no base: refused like an update, unchanged', async () => {
    const w = world();
    const before = snapshot(w.db.attendance_records.rows);

    const answer = await wire(
      submit(w, 'attendance_records.delete', 'teacher', ID.record, {}),
    );

    expect(answer).toMatchObject({
      status: 400,
      code: 'SYNC.BASE_VERSION.REQUIRED',
    });
    expect(answer.details).toMatchObject({
      server_id: ID.record,
      server_updated_at: CURRENT,
    });
    expect(w.db.attendance_records.rows).toEqual(before);
  });

  it('attendance_records.delete intent with the current base deletes', async () => {
    const w = world();

    await expect(
      submit(w, 'attendance_records.delete', 'teacher', ID.record, {}, CURRENT),
    ).resolves.toEqual({ success: true });
    expect(w.db.attendance_records.rows).toEqual([]);
  });
});
