/**
 * Feature 57 FR-032 (features/feature-57-api-sync.md): a conflict answer
 * carries the server record's content only to a caller whom the normal read of
 * that record admits (gradeReadScopeWhere).
 *
 * Real routes with the real RolesGuard; SupabaseGuard is stubbed only to say
 * who is signed in. The services and the read predicate are real, over an
 * in-memory store that applies the grade predicates they send. The write grant
 * and ownership narrowing admit (stand-ins, proved in
 * sync-grade-draft-grant.FR-004.spec.ts). The offline release gates are opened:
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
  authored_version: { base_version: STALE, payload: {} },
  server_version: JSON.parse(JSON.stringify(row)) as Row,
  server_updated_at: SERVER,
});

function world(conflict: Row | null, stored: Row = {}) {
  const grades = [grade(stored), otherGrade()];
  const find = ({ where }: { where: Row }) =>
    Promise.resolve(grades.find((row) => matches(row, where)) ?? null);
  const one = (row: Row) => ({
    findFirst: jest.fn().mockResolvedValue(row),
    findMany: jest.fn().mockResolvedValue([row]),
  });
  const db = withOperationDefaults(
    {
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
        findMany: jest.fn().mockResolvedValue([]),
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
      classes: one({ id: ID.class, organization_id: SCHOOL }),
      class_sections: one({
        id: ID.section,
        classes: { organization_id: SCHOOL },
      }),
      students: one({ id: ID.student }),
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
    [{ role: 'teacher', organization_id: SCHOOL }],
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

async function serve(conflict: Row | null = null, stored: Row = {}) {
  const prisma = world(conflict, stored);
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
    ],
    providers: [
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
      { provide: SyncConflictReadService, useValue: {} },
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
    const http = await serve(conflictOn(grade({})), state);

    const res = await http.get(`/sync/conflicts/${ID.conflict}`);

    expect(res.status).toBe(200);
    expect(res.body.server_version).toBeNull();
    expect(res.text).not.toContain('OWN-ROW-CONTENT');
  });
});
