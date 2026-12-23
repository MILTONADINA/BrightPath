/**
 * Feature 57 FR-030 (features/feature-57-api-sync.md): a sync write of record
 * content to an existing record without a base version is refused with a stable
 * conflict code, gives the server's current version and never overwrites. One
 * block for each record kind POST /sync/intents accepts an upsert for
 * (sync-operation-catalogue.ts): attendance_records, grades, security_rounds.
 *
 * The services, runners and base-version checks are real, over an in-memory
 * store that applies the predicates they send. The grade grant and ownership
 * narrowing are stand-ins that admit; they are proved in
 * sync-grade-draft-grant.FR-004.spec.ts.
 */
import {
  capturingTeacher,
  ORGANIZATION_1_TEACHER_CAPTURE,
} from '../attendance/attendance-capture-grant.spec-helper';
import { ErrorCode } from '../common/errors/error-codes';
import {
  pinClock,
  restoreClock,
} from '../common/testing/fixed-clock.spec-helper';
import { timestampMatchesVersion } from '../common/timestamp-version';
import type { SecurityCapabilityGrantSource } from '../security-ops/security-operations-capability.guard';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncHelperService } from './sync-helper.service';
import type { SyncOperationId } from './sync-operation-catalogue';
import { semanticDigest } from './sync-operation-digest.helper';
import { SyncOperationService } from './sync-operation.service';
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

const TENANT = 'tenant-1';
const USER = 'user-1';
const SCHOOL = 'organization-1';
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
const DAY = '2026-06-02';
const SERVER = new Date('2026-06-03T10:00:00.000Z');
const CURRENT = SERVER.toISOString();
const STALE = '2026-06-03T09:00:00.000Z';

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
      const row = { updated_at: new Date(), ...data };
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

function world() {
  const db = {
    ...capturingTeacher(ORGANIZATION_1_TEACHER_CAPTURE),
    attendance_records: table([storedRegister()]),
    grades: table([storedGrade()]),
    security_rounds: table([storedRound()]),
    sync_conflicts: {
      findFirst: jest.fn().mockResolvedValue(null),
      findFirstOrThrow: jest.fn().mockResolvedValue({ id: id(99) }),
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    tenant_lifecycle_transitions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    classes: {
      findFirst: jest.fn().mockResolvedValue({
        id: ID.class,
        class_teacher_id: null,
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
  };
  const prisma = withOperationDefaults(db, [
    { role: 'teacher', organization_id: SCHOOL },
    { role: 'security', organization_id: SCHOOL },
  ]);
  const grants: SecurityCapabilityGrantSource = {
    grantedCapabilities: () => Promise.resolve(['security.round.record']),
  };
  const audit = { log: jest.fn() };
  const upsert = new SyncUpsertService(prisma, audit as never, grants);
  const operations = new SyncOperationService(
    new SyncHelperService(prisma),
    upsert,
    new SyncDeleteAuthzService(prisma),
    prisma,
    grants,
  );
  return { db, upsert, operations };
}

let sequence = 0;
function intent(
  operationId: SyncOperationId,
  recordId: string,
  payload: Row,
  baseVersion?: string,
): SyncOperationRecordDto {
  sequence += 1;
  const body = { id: recordId, ...payload };
  return Object.assign(new SyncOperationRecordDto(), {
    operation_id: operationId,
    intent_id: id(1000 + sequence),
    idempotency_key: ['intent', 'no-base', String(sequence)].join('-'),
    semantic_digest: semanticDigest(operationId, recordId, body),
    sequence,
    dependencies: [],
    record_id: recordId,
    payload: body,
    ...(baseVersion ? { base_version: baseVersion } : {}),
  });
}

const snapshot = (rows: Row[]) => rows.map((row) => ({ ...row }));

beforeEach(() => pinClock(new Date('2026-06-10T00:00:00.000Z')));
afterEach(restoreClock);

describe('FR-030 attendance_records.upsert', () => {
  const marks = {
    class_id: ID.class,
    date: DAY,
    status: 'submitted',
    notes: 'PHONE',
  };
  const submit = (
    w: ReturnType<typeof world>,
    recordId: string,
    base?: string,
    body: Row = marks,
  ) =>
    w.operations.submit(
      intent('attendance_records.upsert', recordId, body, base),
      USER,
      TENANT,
      ['teacher'],
    );

  it('no base on the existing record id: refused with the server version, unchanged', async () => {
    const w = world();
    const before = snapshot(w.db.attendance_records.rows);

    await expect(submit(w, ID.record)).rejects.toMatchObject({
      code: ErrorCode.SYNC_BASE_VERSION_REQUIRED,
      details: { server_id: ID.record, server_updated_at: CURRENT },
    });
    expect(w.db.attendance_records.rows).toEqual(before);
  });

  it('no base on the existing class and day under a new id: conflict with the server version, unchanged', async () => {
    const w = world();
    const before = snapshot(w.db.attendance_records.rows);

    await expect(submit(w, ID.fresh)).rejects.toMatchObject({
      code: ErrorCode.SYNC_CONFLICT,
      details: {
        server_updated_at: CURRENT,
        server_version: expect.objectContaining({
          id: ID.record,
          notes: 'SERVER',
        }),
      },
    });
    expect(w.db.attendance_records.rows).toEqual(before);
  });

  it('a new register without a base writes', async () => {
    const w = world();
    w.db.attendance_records.rows.length = 0;

    await expect(submit(w, ID.fresh)).resolves.toMatchObject({ created: true });
    expect(w.db.attendance_records.rows).toEqual([
      expect.objectContaining({ id: ID.fresh, notes: 'PHONE' }),
    ]);
  });

  it('the current base writes', async () => {
    const w = world();

    await expect(submit(w, ID.record, CURRENT)).resolves.toMatchObject({
      created: false,
    });
    expect(w.db.attendance_records.rows[0]).toMatchObject({ notes: 'PHONE' });
  });

  it('a stale base still conflicts, unchanged', async () => {
    const w = world();
    const before = snapshot(w.db.attendance_records.rows);

    await expect(submit(w, ID.record, STALE)).rejects.toMatchObject({
      code: ErrorCode.SYNC_CONFLICT,
      details: { server_updated_at: CURRENT },
    });
    expect(w.db.attendance_records.rows).toEqual(before);
  });
});

describe('FR-030 grades.upsert', () => {
  const mark = {
    student_id: ID.student,
    subject_id: ID.subject,
    assessment_id: ID.assessment,
    class_section_id: ID.section,
    term_id: ID.term,
    marks_obtained: 93,
    max_marks: 100,
  };
  const keepMine = { ...mark, _client_intent: 'overwrite' };
  const submit = (
    w: ReturnType<typeof world>,
    recordId: string,
    base?: string,
    body: Row = mark,
  ) =>
    w.operations.submit(
      intent('grades.upsert', recordId, body, base),
      USER,
      TENANT,
      ['teacher'],
    );
  const refusedWithServerVersion = {
    code: ErrorCode.SYNC_CONFLICT,
    details: {
      server_id: ID.record,
      server_updated_at: CURRENT,
      server_version: expect.objectContaining({
        id: ID.record,
        marks_obtained: 50,
      }),
    },
  };

  it('no base on the existing record id: refused with the server version, unchanged', async () => {
    const w = world();
    const before = snapshot(w.db.grades.rows);

    await expect(
      submit(w, ID.record, undefined, keepMine),
    ).rejects.toMatchObject({
      code: ErrorCode.SYNC_BASE_VERSION_REQUIRED,
      details: { server_id: ID.record, server_updated_at: CURRENT },
    });
    expect(w.db.grades.rows).toEqual(before);
  });

  it('no base, overwrite intent, existing grade under a new id: refused, never overwritten', async () => {
    const w = world();
    const before = snapshot(w.db.grades.rows);

    await expect(
      submit(w, ID.fresh, undefined, keepMine),
    ).rejects.toMatchObject(refusedWithServerVersion);
    expect(w.db.grades.rows).toEqual(before);
  });

  it('no base, no intent, different marks under a new id: refused with the server version', async () => {
    const w = world();
    const before = snapshot(w.db.grades.rows);

    await expect(submit(w, ID.fresh)).rejects.toMatchObject(
      refusedWithServerVersion,
    );
    expect(w.db.grades.rows).toEqual(before);
  });

  it('no base, overwrite intent on the record and conflict-apply path: refused with the server record', async () => {
    const w = world();
    const before = snapshot(w.db.grades.rows);

    await expect(
      w.upsert.upsert('grades', { id: ID.record, ...keepMine }, USER, TENANT, [
        'teacher',
      ]),
    ).rejects.toMatchObject({
      code: ErrorCode.SYNC_CONFLICT,
      details: {
        server_id: ID.record,
        server_updated_at: CURRENT,
        server_record: expect.objectContaining({ marks_obtained: 50 }),
      },
    });
    expect(w.db.grades.rows).toEqual(before);
  });

  it('a new grade without a base writes', async () => {
    const w = world();
    w.db.grades.rows.length = 0;

    await expect(submit(w, ID.fresh)).resolves.toMatchObject({ created: true });
    expect(w.db.grades.rows).toEqual([
      expect.objectContaining({ id: ID.fresh, marks_obtained: 93 }),
    ]);
  });

  it('the current base writes', async () => {
    const w = world();

    await expect(submit(w, ID.record, CURRENT)).resolves.toMatchObject({
      created: false,
    });
    expect(w.db.grades.rows[0]).toMatchObject({ marks_obtained: 93 });
  });

  it('a stale base still conflicts, unchanged', async () => {
    const w = world();
    const before = snapshot(w.db.grades.rows);

    await expect(submit(w, ID.record, STALE)).rejects.toMatchObject({
      code: ErrorCode.SYNC_CONFLICT,
      details: { server_updated_at: CURRENT },
    });
    expect(w.db.grades.rows).toEqual(before);
  });
});

describe('FR-030 security_rounds.upsert', () => {
  const patrol = { checkpoint: 'PHONE' };
  const submit = (
    w: ReturnType<typeof world>,
    recordId: string,
    base?: string,
  ) =>
    w.operations.submit(
      intent('security_rounds.upsert', recordId, patrol, base),
      USER,
      TENANT,
      ['security'],
    );

  it('no base on the existing record id: refused with the server version, unchanged', async () => {
    const w = world();
    const before = snapshot(w.db.security_rounds.rows);

    await expect(submit(w, ID.record)).rejects.toMatchObject({
      code: ErrorCode.SYNC_BASE_VERSION_REQUIRED,
      details: { server_id: ID.record, server_updated_at: CURRENT },
    });
    expect(w.db.security_rounds.rows).toEqual(before);
  });

  const push = (w: ReturnType<typeof world>, checkpoint: string) =>
    w.upsert.upsert(
      'security_rounds',
      { id: ID.record, checkpoint },
      USER,
      TENANT,
      ['security'],
    );

  it('no base on the record path with different content: conflict with the server version, unchanged', async () => {
    const w = world();
    const before = snapshot(w.db.security_rounds.rows);

    await expect(push(w, patrol.checkpoint)).rejects.toMatchObject({
      code: ErrorCode.SYNC_CONFLICT,
      details: { server_id: ID.record, server_updated_at: CURRENT },
    });
    expect(w.db.security_rounds.rows).toEqual(before);
  });

  it('an identical create replay on the record path changes nothing and answers the stored version', async () => {
    const w = world();
    const before = snapshot(w.db.security_rounds.rows);

    await expect(push(w, 'SERVER')).resolves.toMatchObject({
      created: false,
      server_updated_at: CURRENT,
    });
    expect(w.db.security_rounds.rows).toEqual(before);
  });

  it('a new round without a base writes', async () => {
    const w = world();

    await expect(submit(w, ID.fresh)).resolves.toMatchObject({ created: true });
    expect(w.db.security_rounds.rows).toHaveLength(2);
  });

  it('the current base is refused because no route edits a round, unchanged', async () => {
    const w = world();
    const before = snapshot(w.db.security_rounds.rows);

    await expect(submit(w, ID.record, CURRENT)).rejects.toMatchObject({
      code: ErrorCode.OPERATION_NOT_PERMITTED,
    });
    expect(w.db.security_rounds.rows).toEqual(before);
  });

  it('a stale base still conflicts, unchanged', async () => {
    const w = world();
    const before = snapshot(w.db.security_rounds.rows);

    await expect(submit(w, ID.record, STALE)).rejects.toMatchObject({
      code: ErrorCode.SYNC_CONFLICT,
      details: { server_updated_at: CURRENT },
    });
    expect(w.db.security_rounds.rows).toEqual(before);
  });
});
