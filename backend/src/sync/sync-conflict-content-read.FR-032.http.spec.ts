/**
 * Feature 57 FR-032 (features/feature-57-api-sync.md): a conflict answer
 * carries the server record's content only to a caller whom the normal read of
 * that record admits (gradeReadScopeWhere for a grade,
 * attendanceRecordReadWhere for a register, the GET /security-ops/rounds rule
 * for a round); a caller it does not admit is told nothing about the record.
 *
 * Real routes with the real RolesGuard; SupabaseGuard is stubbed only to say
 * who is signed in. The services and the read predicate are real, over an
 * in-memory store that applies the grade predicates they send. The write grant
 * and ownership narrowing admit (stand-ins, proved in
 * sync-grade-draft-grant.FR-004.spec.ts), as does the class-marking authority
 * of the current-row read, so the read rule is what is proved there. The offline release gates are opened:
 * they decide whether a route is offered, not who may read a record.
 */
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { asPrisma, matches } from '../common/testing/in-memory-where';
import { requestSnapshotPrisma } from '../common/testing/request-snapshot-prisma.spec-helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { OfflineRecoveryAdmissionGuard } from '../offline/offline-recovery.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { SecurityOperationsCapability } from '../common/capabilities/security-operations.capabilities';
import {
  SECURITY_CAPABILITY_GRANTS,
  type SecurityCapabilityGrantSource,
} from '../security-ops/security-operations-capability.guard';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import { SyncConflictReadController } from './sync-conflict-read.controller';
import { SyncConflictReadService } from './sync-conflict-read.service';
import { SyncConflictResolutionService } from './sync-conflict-resolution.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncHelperService } from './sync-helper.service';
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
jest.mock('../grades/grades-write-authority.helper', () => ({
  ...jest.requireActual('../grades/grades-write-authority.helper'),
  assertGradeDraftsAuthorable: jest.fn(() => Promise.resolve()),
  assertGradeDraftEditable: jest.fn(() => Promise.resolve()),
}));
jest.mock('../attendance/attendance-record-authz.helper', () => ({
  ...jest.requireActual('../attendance/attendance-record-authz.helper'),
  assertAttendanceRecordMutable: jest.fn(() => Promise.resolve()),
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
const ROUND = id(12);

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
  notes: teacherId === USER ? 'OWN-ROW-CONTENT' : HIDDEN,
  updated_at: SERVER,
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

const registerPayload = (recordId: string) => ({
  id: recordId,
  class_id: ID.class,
  date: '2026-06-03',
});

/** A colleague's retained conflict on a register. */
const registerConflict = (row: Row): Row => ({
  ...conflictOn(row),
  principal_id: COLLEAGUE,
  operation_id: 'attendance_records.upsert',
  conflict_class: 'ATTENDANCE_REGISTER',
});

const round = (): Row => ({
  id: ROUND,
  tenant_id: TENANT,
  checkpoint: 'Main gate',
  status: 'clear',
  notes: 'ROUND-CONTENT',
  officer_id: USER,
  round_time: SERVER,
  updated_at: SERVER,
});
const roundConflict = (): Row => ({
  ...conflictOn(round()),
  operation_id: 'security_rounds.upsert',
  conflict_class: 'SECURITY_ROUND',
});

const captureGrant: Row = {
  id: id(900),
  organization_id: SCHOOL,
  role: 'teacher',
};

interface Setup {
  role?: string;
  /** Capabilities the bound grant source holds; none by default. */
  granted?: SecurityOperationsCapability[];
  /** Resolutions already appended to the conflict. */
  history?: Row[];
}

function world(conflict: Row | null, stored: Row = {}, setup: Setup = {}) {
  const grades = [grade(stored), otherGrade()];
  const find = ({ where }: { where: Row }) =>
    Promise.resolve(grades.find((row) => matches(row, where)) ?? null);
  const one = (row: Row) => ({
    findFirst: jest.fn().mockResolvedValue(row),
    findMany: jest.fn().mockResolvedValue([row]),
  });
  const registers = [ownRegister(), otherRegister()];
  const findIn =
    (rows: Row[]) =>
    ({ where }: { where: Row }) =>
      Promise.resolve(rows.find((row) => matches(row, where)) ?? null);
  const db = withOperationDefaults(
    {
      attendance_records: { findFirst: jest.fn(findIn(registers)) },
      // The caller's stored attendance capture grant.
      access_grants: {
        // Answers the capture-grant read (SCHOOL scope) with the stored row.
        findMany: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(where.scope_kind === 'SCHOOL' ? [captureGrant] : []),
        ),
      },
      access_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
      organizations: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest
          .fn()
          .mockResolvedValue([
            { id: SCHOOL, type: 'school', is_active: true, archived_at: null },
          ]),
      },
      security_rounds: { findFirst: jest.fn(findIn([round()])) },
      grades: {
        findFirst: jest.fn(find),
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
        findMany: jest.fn().mockResolvedValue(setup.history ?? []),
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
      students: one({
        id: ID.student,
        organization_id: SCHOOL,
        updated_at: SERVER,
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
    [{ role: setup.role ?? 'teacher', organization_id: SCHOOL }],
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

let db: ReturnType<typeof world>;

async function serve(
  conflict: Row | null = null,
  stored: Row = {},
  setup: Setup = {},
) {
  const prisma = world(conflict, stored, setup);
  db = prisma;
  const grants: SecurityCapabilityGrantSource = {
    grantedCapabilities: () => Promise.resolve(setup.granted ?? []),
  };
  const audit = new AuditService(prisma);
  jest.spyOn(audit, 'log').mockImplementation(() => undefined);
  const upsert = new SyncUpsertService(prisma, audit, grants);
  const helper = new SyncHelperService(prisma);
  const deletes = new SyncDeleteAuthzService(prisma);
  const operations = new SyncOperationService(
    helper,
    upsert,
    deletes,
    prisma,
    grants,
  );
  const moduleRef = await Test.createTestingModule({
    controllers: [
      SyncOperationController,
      SyncRecordController,
      SyncConflictReadController,
    ],
    providers: [
      { provide: PrismaService, useValue: prisma },
      { provide: SyncUpsertService, useValue: upsert },
      { provide: SyncHelperService, useValue: helper },
      { provide: SyncDeleteAuthzService, useValue: deletes },
      { provide: SECURITY_CAPABILITY_GRANTS, useValue: grants },
      { provide: SyncOperationService, useValue: operations },
      {
        provide: SyncOperationBatchService,
        useValue: new SyncOperationBatchService(operations),
      },
      {
        provide: SyncOperationStatusService,
        useValue: new SyncOperationStatusService(prisma),
      },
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
function staleIntent(
  recordId: string,
  operationId = 'grades.upsert',
  body: Row = { id: recordId, ...payload },
) {
  return {
    operation_id: operationId,
    intent_id: id(600),
    idempotency_key: 'intent-content-read-1',
    semantic_digest: semanticDigest(operationId, recordId, body),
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

/** A refusal that says nothing about the stored record. */
function expectNoServerFacts(details: Row | undefined) {
  for (const key of [
    'server_id',
    'server_updated_at',
    'server_record',
    'conflict_id',
    'tombstone_token',
  ]) {
    expect(details ?? {}).not.toHaveProperty(key);
  }
  expect(details?.server_version ?? null).toBeNull();
}

describe('FR-032 a conflict answer carries only what the caller may read', () => {
  it('POST /sync/intents: nothing about a row the caller may not read', async () => {
    const http = await serve();

    const res = await http.post('/sync/intents').send(staleIntent(ID.other));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SYNC.CONFLICT');
    expectNoServerFacts(res.body.error.details);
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

  it('PATCH /sync/record/grades/:id: nothing about an unreadable record', async () => {
    const http = await serve();

    const res = await http.patch(`/sync/record/grades/${ID.other}`).send({
      ...payload,
      student_id: ID.otherStudent,
      class_section_id: ID.otherSection,
      _base_updated_at: STALE,
    });

    expect(res.status).toBe(409);
    expectNoServerFacts(res.body.error.details);
    expect(res.text).not.toContain(HIDDEN);
  });

  it('GET /sync/conflicts/:id: an unreadable record is a missing one', async () => {
    const http = await serve(conflictOn(otherGrade()));

    const res = await http.get(`/sync/conflicts/${ID.conflict}`);

    expect(res.status).toBe(404);
    expect(res.text).not.toContain(ID.other);
    expect(res.text).not.toContain(HIDDEN);
    expect(res.text).not.toContain(AUTHORED);
  });

  it('GET /sync/conflicts/:id: a readable retained version is shown', async () => {
    const http = await serve(conflictOn(grade({})));

    const res = await http.get(`/sync/conflicts/${ID.conflict}`);

    expect(res.status).toBe(200);
    expect(res.body.server_version).toMatchObject({ id: ID.own });
  });

  it('POST /sync/conflicts/:id/resolution: nothing is read or appended', async () => {
    const http = await serve(conflictOn(otherGrade()));

    const res = await http
      .post(`/sync/conflicts/${ID.conflict}/resolution`)
      .send(resolution);

    expect(res.status).toBe(404);
    expect(res.text).not.toContain(HIDDEN);
    expect(db.sync_conflict_resolutions.create).not.toHaveBeenCalled();
  });

  it.each([
    ['a soft-deleted grade', { deleted_at: SERVER }],
    ['a withdrawn grade', { deleted_at: SERVER, withdrawn_at: SERVER }],
    ['a withdrawn learner’s grade', { students: { deleted_at: SERVER } }],
  ])('GET /sync/conflicts/:id: %s is not shown', async (_name, state) => {
    const http = await serve(conflictOn(grade({})), state);

    const res = await http.get(`/sync/conflicts/${ID.conflict}`);

    expect(res.status).toBe(200);
    expect(res.body.server_version).toBeNull();
    expect(res.body.authored_version).toEqual({});
    expect(res.text).not.toContain('OWN-ROW-CONTENT');
    expect(res.text).not.toContain(AUTHORED);
  });

  it('GET /sync/conflicts/:id: a hidden row’s resolution entry is empty', async () => {
    const conflict = conflictOn(grade({}));
    const history = [
      {
        conflict_version: 1,
        resolver_id: COLLEAGUE,
        action: 'KEEP_SERVER',
        intent_id: id(701),
        authored_version: conflict.authored_version,
        server_version: conflict.server_version,
        created_at: SERVER,
      },
    ];
    const http = await serve(conflict, { deleted_at: SERVER }, { history });

    const res = await http.get(`/sync/conflicts/${ID.conflict}`);

    expect(res.status).toBe(200);
    expect(res.body.resolutions).toHaveLength(1);
    expect(res.body.resolutions[0]).toMatchObject({
      authored_version: {},
      server_version: null,
    });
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

  it('POST /sync/intents/batch: an unreadable record is not named', async () => {
    const http = await serve();

    const res = await http
      .post('/sync/intents/batch')
      .send({ items: [staleIntent(ID.other)] });

    expect(res.status).toBe(201);
    expect(res.body[0].status).toBe('CONFLICTED');
    expect(res.body[0]).not.toHaveProperty('server_id');
    expect(res.body[0]).not.toHaveProperty('server_updated_at');
  });

  it('POST /sync/intents/batch: a readable record is named', async () => {
    const http = await serve();

    const res = await http
      .post('/sync/intents/batch')
      .send({ items: [staleIntent(ID.own)] });

    expect(res.body[0]).toMatchObject({
      status: 'CONFLICTED',
      server_id: ID.own,
    });
  });
});

describe('FR-032 an attendance register is read by its class', () => {
  const replay = (recordId: string) =>
    staleIntent(
      recordId,
      'attendance_records.upsert',
      registerPayload(recordId),
    );
  const mine = (row: Row): Row => ({
    ...registerConflict(row),
    principal_id: USER,
    intent_id: id(600),
    authored_version: {
      base_version: STALE,
      payload: registerPayload(row.id as string),
    },
  });

  it('POST /sync/intents replay: no register of another class', async () => {
    const http = await serve(mine(otherRegister()));

    const res = await http.post('/sync/intents').send(replay(ID.other));

    expect(res.status).toBe(409);
    expectNoServerFacts(res.body.error.details);
    expect(res.text).not.toContain(HIDDEN);
  });

  it('POST /sync/intents replay: the class teacher gets the register', async () => {
    const http = await serve(mine(ownRegister()));

    const res = await http.post('/sync/intents').send(replay(ID.own));

    expect(res.status).toBe(409);
    expect(res.body.error.details.server_version).toMatchObject({
      id: ID.own,
      notes: 'OWN-ROW-CONTENT',
    });
  });

  it('GET /sync/conflicts/:id: the class teacher gets both versions', async () => {
    const http = await serve(registerConflict(ownRegister()));

    const res = await http.get(`/sync/conflicts/${ID.conflict}`);

    expect(res.status).toBe(200);
    expect(res.body.server_version).toMatchObject({ id: ID.own });
    expect(res.body.authored_version.payload).toEqual({ remarks: AUTHORED });
  });

  it('GET /sync/conflicts/:id: another class’s register is missing', async () => {
    const http = await serve(registerConflict(otherRegister()));

    const res = await http.get(`/sync/conflicts/${ID.conflict}`);

    expect(res.status).toBe(404);
    expect(res.text).not.toContain(HIDDEN);
    expect(res.text).not.toContain(AUTHORED);
  });

  it('POST resolution: nothing appended for another class’s register', async () => {
    const http = await serve(registerConflict(otherRegister()));

    const res = await http
      .post(`/sync/conflicts/${ID.conflict}/resolution`)
      .send(resolution);

    expect(res.status).toBe(404);
    expect(db.sync_conflict_resolutions.create).not.toHaveBeenCalled();
  });
});

describe('FR-032 a security round is read by the round route rule', () => {
  const officer = { role: 'security', granted: ['security.round.record'] };
  const changed = {
    id: ROUND,
    checkpoint: 'Back gate',
  };

  it('POST /sync/record/security_rounds: the officer gets the version', async () => {
    const http = await serve(null, {}, officer);

    const res = await http.post('/sync/record/security_rounds').send(changed);

    expect(res.status).toBe(409);
    expect(res.body.error.details.server_record).toMatchObject({
      id: ROUND,
      notes: 'ROUND-CONTENT',
    });
  });

  it('GET /sync/conflicts/:id: the officer gets the retained round', async () => {
    const http = await serve(roundConflict(), {}, officer);

    const res = await http.get(`/sync/conflicts/${ID.conflict}`);

    expect(res.status).toBe(200);
    expect(res.body.server_version).toMatchObject({ id: ROUND });
  });

  it('GET /sync/conflicts/:id: without the grant there is no conflict', async () => {
    const http = await serve(roundConflict(), {}, { role: 'security' });

    const res = await http.get(`/sync/conflicts/${ID.conflict}`);

    expect(res.status).toBe(404);
    expect(res.text).not.toContain('ROUND-CONTENT');
  });
});

describe('FR-032 the current-row read and the intent status', () => {
  it('GET /sync/conflicts/attendance_records/:id: own class', async () => {
    const http = await serve();

    const res = await http.get(`/sync/conflicts/attendance_records/${ID.own}`);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(ID.own);
  });

  it('GET /sync/conflicts/attendance_records/:id: another class', async () => {
    const http = await serve();

    const res = await http.get(
      `/sync/conflicts/attendance_records/${ID.other}`,
    );

    expect(res.status).toBe(404);
    expect(res.text).not.toContain(HIDDEN);
  });

  it('GET /sync/conflicts/grades/:id: a deleted grade is a missing one', async () => {
    const http = await serve(null, { deleted_at: SERVER });

    const res = await http.get(`/sync/conflicts/grades/${ID.own}`);

    expect(res.status).toBe(404);
  });

  it.each([
    ['another class’s register', otherRegister, undefined],
    ['the caller’s own register', ownRegister, ID.conflict],
  ])('GET /sync/intents/:intentId/status: %s', async (_name, row, named) => {
    const http = await serve({
      ...registerConflict(row()),
      principal_id: USER,
      intent_id: id(600),
    });

    const res = await http.get(`/sync/intents/${id(600)}/status`);

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('CONFLICTED');
    expect(res.body.conflict_id).toBe(named);
  });
});

describe('FR-032 a refused sync delete of a student or class', () => {
  it.each([
    ['students', ID.student],
    ['classes', ID.class],
  ])('DELETE /sync/record/%s/:id names the version', async (table, row) => {
    const http = await serve(null, {}, { role: 'school_admin' });

    const res = await http.delete(`/sync/record/${table}/${row}`);

    expect(res.status).toBe(409);
    expect(res.body.error.details).toMatchObject({
      server_id: row,
      server_updated_at: SERVER.toISOString(),
    });
  });
});
