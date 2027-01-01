/**
 * Feature 57 FR-032 (features/feature-57-api-sync.md): a conflict answer
 * carries the server record's content only to a caller whom the normal read of
 * that record admits (gradeReadScopeWhere for a grade,
 * attendanceRecordReadWhere for an attendance register).
 *
 * Real routes with the real RolesGuard; SupabaseGuard is stubbed only to say
 * who is signed in. The services and the read predicate are real, over an
 * in-memory store that applies the grade predicates they send. The write grant
 * and ownership narrowing admit (stand-ins, proved in
 * sync-grade-draft-grant.FR-004.spec.ts). The offline release gates are opened:
 * they decide whether a route is offered, not who may read a record.
 */
import {
  ExecutionContext,
  INestApplication,
  RequestMethod,
} from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { AttendanceController } from '../attendance/attendance.controller';
import { AttendanceRecordsService } from '../attendance/attendance-records.service';
import { AttendanceService } from '../attendance/attendance.service';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { asPrisma, matches } from '../common/testing/in-memory-where';
import { requestSnapshotPrisma } from '../common/testing/request-snapshot-prisma.spec-helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { GradesReadController } from '../grades/grades-read.controller';
import { GradesReadsService } from '../grades/grades-reads.service';
import { GradesService } from '../grades/grades.service';
import { OfflinePreloadController } from '../offline/offline-preload.controller';
import { OfflineRecoveryAdmissionGuard } from '../offline/offline-recovery.helper';
import { PrismaService } from '../prisma/prisma.service';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import { ALLOWED_SYNC_TABLES, SyncableTable } from './sync-helper.service';
import { SyncConflictContentInterceptor } from './sync-conflict-content.interceptor';
import { SyncConflictReadController } from './sync-conflict-read.controller';
import { SyncConflictReadService } from './sync-conflict-read.service';
import { SyncConflictResolutionService } from './sync-conflict-resolution.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncHelperService } from './sync-helper.service';
import { SyncModule } from './sync.module';
import { semanticDigest } from './sync-operation-digest.helper';
import { SyncOperationBatchService } from './sync-operation-batch.service';
import { SyncOperationController } from './sync-operation.controller';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationStatusService } from './sync-operation-status.service';
import { SyncRecordController } from './sync-record.controller';
import { SyncUpsertService } from './sync-upsert.service';

jest.mock('./sync-offline-admission.helper', () => ({
  ...jest.requireActual('./sync-offline-admission.helper'),
  assertSyncReplayAdmitted: jest.fn(),
}));
jest.mock('../attendance/attendance-capture-grant.helper', () => ({
  ...jest.requireActual('../attendance/attendance-capture-grant.helper'),
  requireAttendanceCaptureGrants: jest.fn(() => Promise.resolve()),
}));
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
const TENANT = id(100);
const USER = id(101);
const SCHOOL = id(102);
const ID = {
  own: id(1),
  other: id(2),
  class: id(3),
  student: id(4),
  subject: id(5),
  assessment: id(6),
  section: id(7),
  term: id(8),
  otherSection: id(9),
  otherStudent: id(10),
  conflict: id(11),
};
const SERVER = new Date('2026-06-03T10:00:00.000Z');
const STALE = '2026-06-03T09:00:00.000Z';
const HIDDEN = 'OTHER-ROW-CONTENT';
const AUTHORED = 'AUTHORED-CONTENT';
const COLLEAGUE = id(103);

const grade = (over: Row): Row => ({
  id: ID.own,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  student_id: ID.student,
  subject_id: ID.subject,
  assessment_id: ID.assessment,
  class_section_id: ID.section,
  term_id: ID.term,
  marks_obtained: 50,
  max_marks: 100,
  remarks: 'OWN-ROW-CONTENT',
  entered_by: USER,
  verified_at: null,
  deleted_at: null,
  withdrawn_at: null,
  students: { deleted_at: null },
  assessments: { deleted_at: null },
  class_sections: { classes: { organization_id: SCHOOL } },
  updated_at: SERVER,
  ...over,
});
/** Another class section's grade: the teacher has no relationship to it. */
const otherGrade = () =>
  grade({
    id: ID.other,
    student_id: ID.otherStudent,
    class_section_id: ID.otherSection,
    remarks: HIDDEN,
  });

const conflictOn = (row: Row): Row => ({
  id: ID.conflict,
  tenant_id: TENANT,
  principal_id: USER,
  organization_id: SCHOOL,
  intent_id: id(500),
  operation_id: 'grades.upsert',
  record_id: row.id,
  conflict_class: 'STALE_BASE',
  authored_version: { base_version: STALE, payload: { remarks: AUTHORED } },
  server_version: JSON.parse(JSON.stringify(row)) as Row,
  server_updated_at: SERVER,
});

/** A register of a class whose only subject teacher is `teacherId`. */
const register = (recordId: string, teacherId: string): Row => ({
  id: recordId,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  class_id: ID.class,
  status: 'draft',
  date: new Date('2026-06-03T00:00:00.000Z'),
  updated_at: SERVER,
  attendance_entries: [],
  notes: teacherId === USER ? 'OWN-ROW-CONTENT' : HIDDEN,
  classes: {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    class_sections: [
      {
        tenant_id: TENANT,
        class_subjects: [{ tenant_id: TENANT, teacher_id: teacherId }],
      },
    ],
  },
});
const ownRegister = () => register(ID.own, USER);
const otherRegister = () => register(ID.other, COLLEAGUE);

/** A colleague's retained conflict on a register. */
const registerConflict = (row: Row): Row => ({
  ...conflictOn(row),
  principal_id: COLLEAGUE,
  operation_id: 'attendance_records.upsert',
  conflict_class: 'ATTENDANCE_REGISTER',
});

function world(
  conflict: Row | null,
  history: Row[] = [],
  stored: Row = {},
  role = 'teacher',
) {
  const grades = [grade(stored), otherGrade()];
  const find = ({ where }: { where: Row }) =>
    Promise.resolve(grades.find((row) => matches(row, where)) ?? null);
  const one = (row: Row) => ({
    findFirst: jest.fn().mockResolvedValue(row),
    findMany: jest.fn().mockResolvedValue([row]),
  });
  const registers = [ownRegister(), otherRegister()];
  const db = withOperationDefaults(
    {
      attendance_records: {
        findFirst: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(registers.find((row) => matches(row, where)) ?? null),
        ),
      },
      grades: {
        findFirst: jest.fn(find),
        findMany: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(grades.filter((row) => matches(row, where))),
        ),
        count: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(grades.filter((row) => matches(row, where)).length),
        ),
        update: jest.fn(),
        create: jest.fn(),
      },
      sync_conflicts: {
        findFirst: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(
            conflict && matches(conflict, where) ? conflict : null,
          ),
        ),
        findFirstOrThrow: jest.fn().mockResolvedValue({ id: ID.conflict }),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      sync_conflict_resolutions: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue(history),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn(({ data }: { data: Row }) =>
          Promise.resolve({ ...data, created_at: SERVER }),
        ),
      },
      tenant_lifecycle_transitions: one({}),
      class_subjects: one({
        class_section_id: ID.section,
        subject_id: ID.subject,
      }),
      timetable_entries: { findMany: jest.fn().mockResolvedValue([]) },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      classes: one({
        id: ID.class,
        organization_id: SCHOOL,
        updated_at: SERVER,
      }),
      class_sections: one({
        id: ID.section,
        classes: { organization_id: SCHOOL },
      }),
      // A live student of the caller's school: the admin's delete authority
      // admits it, and its name is content no conflict answer may carry.
      students: one({
        id: ID.student,
        organization_id: SCHOOL,
        updated_at: SERVER,
        first_name: SENTINEL,
      }),
      student_enrollments: {
        findMany: jest.fn().mockResolvedValue(
          [
            [ID.student, ID.section],
            [ID.otherStudent, ID.otherSection],
          ].map(([student_id, class_section_id]) => ({
            student_id,
            class_section_id,
            term_id: ID.term,
            class_sections: { class_id: ID.class },
          })),
        ),
      },
      assessments: one({
        id: ID.assessment,
        max_marks: 100,
        subject_id: ID.subject,
        term_id: ID.term,
        class_section_id: ID.class,
      }),
      subjects: one({ id: ID.subject }),
      terms: one({ id: ID.term }),
    },
    [{ role, organization_id: SCHOOL }],
  );
  const models = requestSnapshotPrisma(TENANT, {
    ...db,
    $queryRaw: jest.fn().mockResolvedValue([
      {
        id: ID.assessment,
        status: 'draft',
        max_marks: 100,
        max_marks_exact: '100.0000',
      },
    ]),
  });
  models.profiles = {
    ...(models.profiles as Row),
    findFirst: jest.fn().mockResolvedValue({ organization_id: SCHOOL }),
  };
  models.$transaction = jest.fn((work: (tx: unknown) => unknown) =>
    work(models),
  );
  return asPrisma(models);
}

let app: INestApplication | undefined;
afterEach(async () => app?.close());

async function serve(
  conflict: Row | null = null,
  history: Row[] = [],
  stored: Row = {},
  role = 'teacher',
) {
  const prisma = world(conflict, history, stored, role);
  const audit = new AuditService(prisma);
  jest.spyOn(audit, 'log').mockImplementation(() => undefined);
  const upsert = new SyncUpsertService(prisma, audit);
  const helper = new SyncHelperService(prisma);
  const deletes = new SyncDeleteAuthzService(prisma);
  const moduleRef = await Test.createTestingModule({
    controllers: [
      SyncOperationController,
      SyncRecordController,
      SyncConflictReadController,
      AttendanceController,
      GradesReadController,
    ],
    providers: [
      {
        provide: AttendanceService,
        useValue: {
          findOneRecord: AttendanceRecordsService.prototype.findOneRecord.bind({
            prisma,
          }),
        },
      },
      {
        provide: GradesService,
        useValue: new GradesReadsService(prisma),
      },
      { provide: PrismaService, useValue: prisma },
      { provide: SyncUpsertService, useValue: upsert },
      { provide: SyncHelperService, useValue: helper },
      { provide: SyncDeleteAuthzService, useValue: deletes },
      {
        provide: SyncOperationService,
        useValue: new SyncOperationService(helper, upsert, deletes, prisma),
      },
      { provide: SyncOperationBatchService, useValue: {} },
      { provide: SyncOperationStatusService, useValue: {} },
      {
        provide: SyncConflictReadService,
        useValue: new SyncConflictReadService(prisma, deletes),
      },
      {
        provide: SyncConflictResolutionService,
        useValue: new SyncConflictResolutionService(
          prisma,
          helper,
          upsert,
          deletes,
        ),
      },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest();
        req.user = { sub: USER, tenant_id: TENANT };
        return true;
      },
    })
    .overrideGuard(OfflineRecoveryAdmissionGuard)
    .useValue({ canActivate: () => true })
    .compile();
  app = moduleRef.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
  return request(app.getHttpServer());
}

const payload = {
  student_id: ID.student,
  subject_id: ID.subject,
  assessment_id: ID.assessment,
  class_section_id: ID.section,
  term_id: ID.term,
  marks_obtained: 10,
  max_marks: 100,
};

/** A stale write naming `recordId` with the caller's own class in the body. */
function staleIntent(recordId: string) {
  const body = { id: recordId, ...payload };
  return {
    operation_id: 'grades.upsert',
    intent_id: id(600),
    idempotency_key: 'intent-content-read-1',
    semantic_digest: semanticDigest('grades.upsert', recordId, body),
    sequence: 1,
    dependencies: [],
    record_id: recordId,
    base_version: STALE,
    payload: body,
  };
}

const resolution = {
  action: 'KEEP_SERVER',
  resolution_version: 1,
  intent_id: id(700),
  idempotency_key: 'resolution-content-read-1',
};

describe('FR-032 a conflict answer carries only what the caller may read', () => {
  it('POST /sync/intents: a row the caller may not read is named, not shown', async () => {
    const http = await serve();

    const res = await http.post('/sync/intents').send(staleIntent(ID.other));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SYNC.CONFLICT');
    expect(res.body.error.details).toMatchObject({
      conflict_id: ID.conflict,
      server_version: null,
    });
    expect(res.text).not.toContain(HIDDEN);
  });

  it('POST /sync/intents: the caller who may read the row gets it', async () => {
    const http = await serve();

    const res = await http.post('/sync/intents').send(staleIntent(ID.own));

    expect(res.status).toBe(409);
    expect(res.body.error.details.server_version).toMatchObject({
      id: ID.own,
      remarks: 'OWN-ROW-CONTENT',
    });
  });

  it('PATCH /sync/record/grades/:id: the 409 omits an unreadable record', async () => {
    const http = await serve();

    const res = await http.patch(`/sync/record/grades/${ID.other}`).send({
      ...payload,
      student_id: ID.otherStudent,
      class_section_id: ID.otherSection,
      _base_updated_at: STALE,
    });

    expect(res.status).toBe(409);
    expect(res.body.error.details.server_id).toBe(ID.other);
    expect(res.body.error.details).not.toHaveProperty('server_record');
    expect(res.text).not.toContain(HIDDEN);
  });

  it('GET /sync/conflicts/:id: an unreadable retained version is absent', async () => {
    const http = await serve(conflictOn(otherGrade()));

    const res = await http.get(`/sync/conflicts/${ID.conflict}`);

    expect(res.status).toBe(200);
    expect(res.body.server_version).toBeNull();
    expect(res.body.record_id).toBe(ID.other);
    expect(res.text).not.toContain(HIDDEN);
  });

  it('GET /sync/conflicts/:id: a readable retained version is shown', async () => {
    const http = await serve(conflictOn(grade({})));

    const res = await http.get(`/sync/conflicts/${ID.conflict}`);

    expect(res.status).toBe(200);
    expect(res.body.server_version).toMatchObject({ id: ID.own });
    expect(res.body.authored_version.payload).toEqual({ remarks: AUTHORED });
  });

  it('GET /sync/conflicts/:id: an unreadable row gives no authored version', async () => {
    const http = await serve({
      ...conflictOn(otherGrade()),
      principal_id: COLLEAGUE,
    });

    const res = await http.get(`/sync/conflicts/${ID.conflict}`);

    expect(res.status).toBe(200);
    expect(res.body.authored_version).toEqual({});
    expect(res.text).not.toContain(AUTHORED);
  });

  it('GET /sync/conflicts/:id: the teacher of the class gets the register', async () => {
    const http = await serve(registerConflict(ownRegister()));

    const res = await http.get(`/sync/conflicts/${ID.conflict}`);

    expect(res.status).toBe(200);
    expect(res.body.server_version).toMatchObject({
      id: ID.own,
      notes: 'OWN-ROW-CONTENT',
    });
    expect(res.body.authored_version.payload).toEqual({ remarks: AUTHORED });
  });

  it('GET /sync/conflicts/:id: a teacher of another class gets no register', async () => {
    const http = await serve(registerConflict(otherRegister()));

    const res = await http.get(`/sync/conflicts/${ID.conflict}`);

    expect(res.status).toBe(200);
    expect(res.body.server_version).toBeNull();
    expect(res.body.authored_version).toEqual({});
    expect(res.text).not.toContain(HIDDEN);
    expect(res.text).not.toContain(AUTHORED);
  });

  it('POST /sync/conflicts/:id/resolution: no register for another class', async () => {
    const http = await serve(registerConflict(otherRegister()));

    const res = await http
      .post(`/sync/conflicts/${ID.conflict}/resolution`)
      .send(resolution);

    expect(res.status).toBe(201);
    expect(res.body.server_version).toBeNull();
    expect(res.body.authored_version).toEqual({});
    expect(res.text).not.toContain(HIDDEN);
    expect(res.text).not.toContain(AUTHORED);
  });

  it('GET /sync/conflicts/:id: an unreadable resolution entry is empty too', async () => {
    const conflict = conflictOn(otherGrade());
    const http = await serve(conflict, [
      {
        conflict_version: 1,
        resolver_id: COLLEAGUE,
        action: 'KEEP_SERVER',
        intent_id: id(701),
        authored_version: conflict.authored_version,
        server_version: conflict.server_version,
        created_at: SERVER,
      },
    ]);

    const res = await http.get(`/sync/conflicts/${ID.conflict}`);

    expect(res.status).toBe(200);
    expect(res.body.resolutions).toHaveLength(1);
    expect(res.body.resolutions[0]).toMatchObject({
      authored_version: {},
      server_version: null,
    });
    expect(res.text).not.toContain(HIDDEN);
    expect(res.text).not.toContain(AUTHORED);
  });

  it('GET /sync/conflicts/:id: no retained server record, no authored content', async () => {
    const http = await serve({
      ...conflictOn(grade({})),
      server_version: null,
    });

    const res = await http.get(`/sync/conflicts/${ID.conflict}`);

    expect(res.status).toBe(200);
    expect(res.body.server_version).toBeNull();
    expect(res.body.authored_version).toEqual({});
    expect(res.text).not.toContain(AUTHORED);
  });

  it('POST /sync/conflicts/:id/resolution: the result omits it too', async () => {
    const http = await serve(conflictOn(otherGrade()));

    const res = await http
      .post(`/sync/conflicts/${ID.conflict}/resolution`)
      .send(resolution);

    expect(res.status).toBe(201);
    expect(res.body.server_version).toBeNull();
    expect(res.text).not.toContain(HIDDEN);
  });

  it.each([
    ['a soft-deleted grade', { deleted_at: SERVER }],
    ['a withdrawn grade', { deleted_at: SERVER, withdrawn_at: SERVER }],
    ['a withdrawn learner’s grade', { students: { deleted_at: SERVER } }],
  ])('GET /sync/conflicts/:id: %s is not shown', async (_name, state) => {
    const http = await serve(conflictOn(grade({})), [], state);

    const res = await http.get(`/sync/conflicts/${ID.conflict}`);

    expect(res.status).toBe(200);
    expect(res.body.server_version).toBeNull();
    expect(res.text).not.toContain('OWN-ROW-CONTENT');
  });
});

/**
 * FR-032 census: every syncable table, every place a conflict answer leaves,
 * and the one helper that builds its content.
 */
const SENTINEL = 'CENSUS-HIDDEN-CONTENT';

/** A colleague's retained conflict whose snapshot carries the sentinel. */
const censusConflict = (table: SyncableTable): Row => ({
  ...conflictOn({ ...otherGrade(), id: ID.own, remarks: SENTINEL }),
  principal_id: COLLEAGUE,
  operation_id: `${table}.upsert`,
  server_version:
    table === 'attendance_records'
      ? {
          ...otherRegister(),
          notes: SENTINEL,
          updated_at: SERVER.toISOString(),
        }
      : { id: ID.other, remarks: SENTINEL, notes: SENTINEL },
});

type Http = Awaited<ReturnType<typeof serve>>;

const attendanceBody = (recordId: string) => ({
  id: recordId,
  class_id: ID.class,
  date: '2026-06-03',
});

const writeBody = (table: SyncableTable, recordId: string): Row =>
  table === 'attendance_records'
    ? attendanceBody(recordId)
    : {
        ...payload,
        id: recordId,
        student_id: ID.otherStudent,
        class_section_id: ID.otherSection,
      };

const PLACES: [
  string,
  (http: Http, table: SyncableTable) => Promise<unknown>,
][] = [
  [
    'GET /sync/conflicts/:id',
    (http) => http.get(`/sync/conflicts/${ID.conflict}`),
  ],
  [
    'POST /sync/conflicts/:id/resolution',
    (http) =>
      http.post(`/sync/conflicts/${ID.conflict}/resolution`).send(resolution),
  ],
  [
    'GET /sync/conflicts/:table/:id',
    (http, table) => http.get(`/sync/conflicts/${table}/${ID.other}`),
  ],
  [
    'POST /sync/intents',
    (http, table) => {
      const body = writeBody(table, ID.other);
      const operation = `${table}.upsert`;
      return http.post('/sync/intents').send({
        ...staleIntent(ID.other),
        operation_id: operation,
        semantic_digest: semanticDigest(operation, ID.other, body),
        payload: body,
      });
    },
  ],
  [
    'POST /sync/record/:table',
    (http, table) =>
      http
        .post(`/sync/record/${table}`)
        .send({ ...writeBody(table, ID.other), _base_updated_at: STALE }),
  ],
  [
    'PATCH /sync/record/:table/:id',
    (http, table) =>
      http
        .patch(`/sync/record/${table}/${ID.other}`)
        .send({ ...writeBody(table, ID.other), _base_updated_at: STALE }),
  ],
  [
    'DELETE /sync/record/:table/:id',
    (http, table) =>
      http.delete(
        `/sync/record/${table}/${ID.other}?_base_updated_at=${STALE}`,
      ),
  ],
];

/**
 * The answer each cell ends in, in PLACES order, so a cell cannot pass by
 * being refused somewhere unplanned. 200, 201 and 409 are answers built about
 * a stored row; the rest refuse before any conflict.
 */
const ENDS: Record<SyncableTable, number[]> = {
  attendance_records: [200, 201, 200, 409, 409, 409, 409],
  grades: [200, 201, 403, 409, 409, 409, 403],
  security_rounds: [200, 201, 400, 403, 403, 403, 403],
  students: [404, 404, 400, 400, 400, 400, 409],
  classes: [404, 404, 400, 400, 400, 400, 409],
};

/** A reached answer still names the conflict and version, without the row. */
function expectIdsOnly(status: number, body: Row) {
  if (status === 409) {
    const details = (body.error as { details: Row }).details;
    expect(details.server_updated_at).toEqual(expect.any(String));
    expect(details).not.toHaveProperty('server_record');
    expect(details.server_version ?? null).toBeNull();
    expect(details.conflict_id ?? details.server_id).toEqual(
      expect.any(String),
    );
  } else if (status === 201 || 'conflict_id' in body) {
    expect(body.conflict_id).toBe(ID.conflict);
    expect(body.server_version).toBeNull();
    expect(body.authored_version).toEqual({});
  } else {
    expect(Object.keys(body).sort()).toEqual(['id', 'updated_at']);
  }
}

describe('FR-032 census: no table gives a caller content it cannot read', () => {
  const cells = ALLOWED_SYNC_TABLES.flatMap((table) =>
    PLACES.map(
      ([place, call], index) =>
        [table, place, call, ENDS[table][index]] as const,
    ),
  );

  it.each(cells)('%s: %s', async (table, _place, call, status) => {
    // A teacher of another class; where no teacher reaches the route, an admin.
    const role =
      table === 'attendance_records' || table === 'grades'
        ? 'teacher'
        : 'admin';
    const http = await serve(censusConflict(table), [], { remarks: 'x' }, role);

    const res = (await call(http, table)) as {
      status: number;
      text: string;
      body: Row;
    };

    expect(res.status).toBe(status);
    if ([200, 201, 409].includes(status)) expectIdsOnly(status, res.body);
    expect(res.text).not.toContain(SENTINEL);
    expect(res.text).not.toContain(HIDDEN);
  });
});

describe('FR-032 census: a students conflict answer', () => {
  it('DELETE /sync/record/students/:id: ids and version values only', async () => {
    const http = await serve(null, [], {}, 'admin');

    const res = await http.delete(
      `/sync/record/students/${ID.student}?_base_updated_at=${STALE}`,
    );

    expect(res.status).toBe(409);
    expect((res.body as { error: Row }).error).toMatchObject({
      code: 'SYNC.CONFLICT',
    });
    expect((res.body as { error: { details: Row } }).error.details).toEqual({
      server_id: ID.student,
      server_updated_at: SERVER.toISOString(),
    });
    expect(res.text).not.toContain(SENTINEL);
  });
});

describe('FR-032 census: an admitted caller gets exactly the normal read', () => {
  const normal = async (http: Http, table: 'attendance_records' | 'grades') => {
    if (table === 'attendance_records') {
      const res = await http.get(`/attendance/records/${ID.own}`);
      expect(res.status).toBe(200);
      return res.body as Row;
    }
    const res = await http.get('/grades');
    expect(res.status).toBe(200);
    const rows = (res.body as { data: Row[] }).data;
    return rows.find((row) => row.id === ID.own) as Row;
  };
  const snapshot = (table: 'attendance_records' | 'grades'): Row =>
    table === 'grades'
      ? conflictOn(grade({ remarks: 'RETAINED-SNAPSHOT' }))
      : { ...registerConflict(ownRegister()), principal_id: USER };

  describe.each(['attendance_records', 'grades'] as const)('%s', (table) => {
    it('GET /sync/conflicts/:id', async () => {
      const http = await serve(snapshot(table));
      const expected = await normal(http, table);

      const res = await http.get(`/sync/conflicts/${ID.conflict}`);

      expect(res.body.server_version).toEqual(expected);
    });

    it('POST /sync/conflicts/:id/resolution', async () => {
      const http = await serve(snapshot(table));
      const expected = await normal(http, table);

      const res = await http
        .post(`/sync/conflicts/${ID.conflict}/resolution`)
        .send(resolution);

      expect(res.body.server_version).toEqual(expected);
    });

    it('GET /sync/conflicts/:table/:id', async () => {
      const http = await serve();
      const expected = await normal(http, table);

      const res = await http.get(`/sync/conflicts/${table}/${ID.own}`);

      // This route asks the delete authority first, and no capability is named
      // for deleting a grade: it admits nobody to one, and carries nothing.
      if (table === 'grades') {
        expect(res.status).toBe(403);
        expect(res.text).not.toContain('OWN-ROW-CONTENT');
        return;
      }
      expect(res.body).toEqual(expected);
    });

    it('POST /sync/intents', async () => {
      const http = await serve();
      const expected = await normal(http, table);
      const body =
        table === 'grades'
          ? { id: ID.own, ...payload }
          : attendanceBody(ID.own);
      const operation = `${table}.upsert`;

      const res = await http.post('/sync/intents').send({
        ...staleIntent(ID.own),
        operation_id: operation,
        semantic_digest: semanticDigest(operation, ID.own, body),
        payload: body,
      });

      expect(res.status).toBe(409);
      expect(res.body.error.details.server_version).toEqual(expected);
    });

    it('PATCH /sync/record/:table/:id', async () => {
      const http = await serve();
      const expected = await normal(http, table);
      const body = table === 'grades' ? payload : attendanceBody(ID.own);

      const res = await http
        .patch(`/sync/record/${table}/${ID.own}`)
        .send({ ...body, _base_updated_at: STALE });

      expect(res.status).toBe(409);
      expect(res.body.error.details.server_record).toEqual(expected);
    });
  });
});

/** Every product .ts file under backend/src. */
function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sources(path);
    return /\.ts$/.test(entry.name) &&
      !/(\.spec|\.test|\.spec-helper)\.ts$/.test(entry.name)
      ? [path]
      : [];
  });
}

/** A conflict store, or the helper that throws the refusal with its row. */
const CONFLICT_SOURCE =
  /\b(sync_conflicts|sync_conflict_resolutions|throwSyncConflict)\b/;
const IMPORT = /(?:\bfrom|\bimport|\brequire\()\s*\(?\s*'((?:\.|src\/)[^']*)'/g;

/**
 * The files that can reach a stored conflict: those naming a source, and every
 * file that imports one of them, however far. A module file only wires classes
 * and answers nothing, so reach stops there.
 */
function conflictReach(files: { name: string; text: string }[]): string[] {
  const imports = files.map((file) => ({
    name: file.name,
    targets: [...file.text.matchAll(IMPORT)].map(([, spec]) => {
      const target = spec.startsWith('src/')
        ? spec.slice(4)
        : join(dirname(file.name), spec);
      return `${target}.ts`;
    }),
  }));
  const reach = new Set(
    files
      .filter((file) => CONFLICT_SOURCE.test(file.text))
      .map((file) => file.name),
  );
  let size = 0;
  while (size !== reach.size) {
    size = reach.size;
    for (const file of imports) {
      if (file.name.endsWith('.module.ts')) continue;
      if (file.targets.some((target) => reach.has(target))) {
        reach.add(file.name);
      }
    }
  }
  return [...reach].sort();
}

/** Every route a controller class answers, inherited handlers included. */
function routesOf(controller: { prototype: object }): string[] {
  const routes: string[] = [];
  let proto: object | null = controller.prototype;
  while (proto && proto !== Object.prototype) {
    for (const name of Object.getOwnPropertyNames(proto)) {
      const handler = Object.getOwnPropertyDescriptor(proto, name)
        ?.value as unknown;
      if (typeof handler !== 'function') continue;
      const verb = Reflect.getMetadata(METHOD_METADATA, handler) as
        RequestMethod | undefined;
      if (verb === undefined) continue;
      const path = Reflect.getMetadata(PATH_METADATA, handler) as string;
      routes.push(`${RequestMethod[verb]} ${path} ${name}`);
    }
    proto = Object.getPrototypeOf(proto) as object | null;
  }
  return routes.sort();
}

/**
 * Every route of SyncModule, and of the one controller outside it that reaches a
 * conflict source. A new one fails until it is listed here, which
 * means deciding whether it can answer a conflict and, if so, proving it above.
 */
const ROUTES: Record<string, string[]> = {
  SyncConflictReadController: [
    'GET :conflictId getConflict',
    'GET :table/:id read',
    'POST :conflictId/resolution resolve',
  ],
  NativeOfflineJourneysController: [
    'GET error-registry registry',
    'GET intents/:intentId status',
    'POST intents register',
  ],
  SyncRetainedReportController: [
    'GET / list',
    'GET :reportId read',
    'POST / create',
  ],
  RetentionRuleController: [
    'GET / state',
    'POST draft draft',
    'POST publish publish',
    'POST terminate terminate',
  ],
  SyncRepairAdvisoryController: ['POST / acknowledge'],
  SyncDatasetPreloadController: [
    'GET datasets/:datasetId/preload preload',
    'POST leases/:leaseId/renew renew',
  ],
  SyncOfflineController: ['POST offline-pack getOfflinePack'],
  SyncRecordController: [
    'DELETE record/:table/:id syncRecordDelete',
    'PATCH record/:table/:id syncRecordUpdate',
    'POST record/:table syncRecordCreate',
  ],
  TypedOperationIntakeController: ['POST operations submit'],
  SyncOperationController: [
    'GET intents/:intentId/status status',
    'POST intents submit',
    'POST intents/batch submitBatch',
  ],
  SyncController: ['POST :table refuseTableEnvelope'],
  OfflinePreloadController: ['GET preload preload'],
};

/**
 * Every file that can reach a stored conflict. A new one fails until listed.
 */
const REACH: string[] = [
  'common/graph-api-sync-policy-helper.ts',
  'offline/offline-preload-attendance.util.ts',
  'offline/offline-preload-collections.helper.ts',
  'offline/offline-preload-profile-gate.helper.ts',
  'offline/offline-preload.controller.ts',
  'offline/offline-preload.service.ts',
  'sync/dto/sync-operation-batch-item.dto.ts',
  'sync/dto/sync-operation-batch.dto.ts',
  'sync/dto/sync-operation-record.dto.ts',
  'sync/dto/sync-params.dto.ts',
  'sync/sync-clinic.runner.ts',
  'sync/sync-conflict-access.helper.ts',
  'sync/sync-conflict-apply.helper.ts',
  'sync/sync-conflict-content.helper.ts',
  'sync/sync-conflict-content.interceptor.ts',
  'sync/sync-conflict-read.controller.ts',
  'sync/sync-conflict-read.service.ts',
  'sync/sync-conflict-resolution.service.ts',
  'sync/sync-conflict-store.helper.ts',
  'sync/sync-conflict-view.helper.ts',
  'sync/sync-dataset-preload-page.helper.ts',
  'sync/sync-dataset-preload.controller.ts',
  'sync/sync-dataset-preload.helper.ts',
  'sync/sync-dataset-preload.service.ts',
  'sync/sync-delete-authz.service.ts',
  'sync/sync-grade-authority.helper.ts',
  'sync/sync-helper.service.ts',
  'sync/sync-intent-replay-policy.helper.ts',
  'sync/sync-offline-pack.helper.ts',
  'sync/sync-offline-profile.ts',
  'sync/sync-offline.controller.ts',
  'sync/sync-operation-admission.helper.ts',
  'sync/sync-operation-authority.helper.ts',
  'sync/sync-operation-base.helper.ts',
  'sync/sync-operation-batch.service.ts',
  'sync/sync-operation-catalogue.ts',
  'sync/sync-operation-commit.helper.ts',
  'sync/sync-operation-conflict-contract.ts',
  'sync/sync-operation-conflict-replay.helper.ts',
  'sync/sync-operation-conflict-result.ts',
  'sync/sync-operation-intent.helper.ts',
  'sync/sync-operation-journey.ts',
  'sync/sync-operation-school.helper.ts',
  'sync/sync-operation-status.service.ts',
  'sync/sync-operation-validate.helper.ts',
  'sync/sync-operation.controller.ts',
  'sync/sync-operation.service.ts',
  'sync/sync-push-body.decorator.ts',
  'sync/sync-record-conflict.helper.ts',
  'sync/sync-record-scope.helper.ts',
  'sync/sync-record-write.helper.ts',
  'sync/sync-record.controller.ts',
  'sync/sync-security-round.runner.ts',
  'sync/sync-soft-delete.helper.ts',
  'sync/sync-upsert-authz.ts',
  'sync/sync-upsert.helpers.ts',
  'sync/sync-upsert.runners.ts',
  'sync/sync-upsert.service.ts',
];

/**
 * The controllers among them. The first three answer conflicts and are wired;
 * the others reach SyncHelperService for their pulls only, and their routes are
 * listed above so none gains a handler unseen.
 */
const REACHING_CONTROLLERS = [
  'sync/sync-conflict-read.controller.ts',
  'sync/sync-operation.controller.ts',
  'sync/sync-record.controller.ts',
  'offline/offline-preload.controller.ts',
  'sync/sync-dataset-preload.controller.ts',
  'sync/sync-offline.controller.ts',
];

/**
 * Every controller of SyncModule: true when its answers can carry a stored row
 * of a sync conflict, so it must use the interceptor. The others: offline pack
 * and preload are pulls under their own scope (SyncHelperService is used there
 * for queryTableSafe and resolvePullScope only); the retained report and repair
 * advisory read their own records; the typed operation intake and the native
 * journeys answer receipts; POST /sync/:table is disabled.
 */
const CONTROLLERS: Record<string, boolean> = {
  SyncConflictReadController: true,
  SyncRecordController: true,
  SyncOperationController: true,
  SyncOfflineController: false,
  SyncDatasetPreloadController: false,
  SyncRetainedReportController: false,
  RetentionRuleController: false,
  SyncRepairAdvisoryController: false,
  TypedOperationIntakeController: false,
  NativeOfflineJourneysController: false,
  SyncController: false,
};

describe('FR-032 census: one way to build a conflict answer', () => {
  const root = join(__dirname, '..');
  const files = sources(root).map((path) => ({
    name: relative(root, path),
    text: readFileSync(path, 'utf8'),
  }));

  it('only these files name a server row in a conflict', () => {
    const naming = files
      .filter((file) => /\bserver_(record|version)\b/.test(file.text))
      .map((file) => file.name)
      .sort();

    expect(naming).toEqual([
      'common/errors/error-contract.redaction.ts',
      'common/errors/error-contract.registry.ts',
      'sync/dto/sync-response.dto.ts',
      'sync/sync-conflict-content.helper.ts',
      'sync/sync-conflict-resolution.service.ts',
      'sync/sync-conflict-store.helper.ts',
      'sync/sync-conflict-view.helper.ts',
      'sync/sync-grade-withdrawal.ts',
      'sync/sync-operation-conflict-replay.helper.ts',
      'sync/sync-operation-conflict-result.ts',
      'sync/sync-upsert.helpers.ts',
    ]);
  });

  it('every SyncModule controller is classified and wired', () => {
    const registered = Reflect.getMetadata('controllers', SyncModule) as {
      name: string;
    }[];
    expect(registered.map((c) => c.name).sort()).toEqual(
      Object.keys(CONTROLLERS).sort(),
    );
    for (const controller of registered) {
      const wired = (
        (Reflect.getMetadata('__interceptors__', controller) ?? []) as unknown[]
      ).includes(SyncConflictContentInterceptor);
      expect([controller.name, wired]).toEqual([
        controller.name,
        CONTROLLERS[controller.name],
      ]);
    }
  });

  it('every SyncModule route is listed', () => {
    const registered = Reflect.getMetadata('controllers', SyncModule) as {
      name: string;
      prototype: object;
    }[];

    expect(
      Object.fromEntries(
        [...registered, OfflinePreloadController].map((c) => [
          c.name,
          routesOf(c),
        ]),
      ),
    ).toEqual(ROUTES);
  });

  it('only these files reach a stored conflict', () => {
    expect(conflictReach(files)).toEqual(REACH);
  });

  it('no other controller reaches a stored conflict', () => {
    const controllers = conflictReach(files).filter((name) =>
      /@Controller\(/.test(files.find((file) => file.name === name)!.text),
    );

    expect(controllers).toEqual([...REACHING_CONTROLLERS].sort());
  });

  it('the raw row conflict read builds its row through the helper', () => {
    const service = files.find(
      (file) => file.name === 'sync/sync-conflict-read.service.ts',
    );

    expect(service?.text).toContain('readConflictRowAsCaller(');
  });
});
