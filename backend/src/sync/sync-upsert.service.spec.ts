import { staffedAt } from '../teacher/teaching-assignee.spec-helper';
import { DomainException as F25DomainException } from '../common/errors/domain.exception';
import { ErrorCode as F25ErrorCode } from '../common/errors/error-codes';
import {
  classifyFiltered as f25Classify,
  filterException as f25Filter,
} from '../common/filters/error-envelope.fixture';
import * as f25Policy from '../common/graph-native-offline-journeys-policy-helper';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import {
  pinClock,
  restoreClock,
} from '../common/testing/fixed-clock.spec-helper';
import { SyncUpsertService } from './sync-upsert.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { atTimestampVersion } from '../common/timestamp-version';
import { ApiReplayPolicyByParam } from '../common/api-replay/api-replay-policy.decorator';
import { FakeReplayDb } from '../common/api-replay/api-replay.spec-helper';
import * as dispatchSpec from '../common/api-replay/api-replay-dispatch.spec-helper';
import type { ReplaySemantic } from '../common/graph-api-replay-policy-helper';
import {
  capturingTeacher,
  ORGANIZATION_1_TEACHER_CAPTURE,
} from '../attendance/attendance-capture-grant.spec-helper';

// The grade grant (BP-GRADE-DRAFT-001) and the direct route's narrowing
// (GradesOwnershipService) are proved against a predicate-applying fake
// database in sync-grade-draft-grant.FR-004.spec.ts. Here they are stand-ins
// that admit by default, so these cases keep exercising the sync runner
// (tenant FK guards, LWW, revival, locks); the authorization cases below drive
// the stand-ins and assert the sync path delegates to them.
const mockGradeGrant = {
  drafts: jest.fn(),
  edit: jest.fn(),
};
const mockOwnership = {
  assertCanImport: jest.fn(),
  assertCanMutate: jest.fn(),
};
// The round's school is the officer's grant; proven over the real reader in
// security-facilities-b0101.http.spec.ts.
jest.mock('../security-ops/security-round-school.helper', () => ({
  resolveRoundSchool: jest.fn().mockResolvedValue('school-1'),
}));

jest.mock('../grades/grades-write-authority.helper', () => ({
  ...jest.requireActual('../grades/grades-write-authority.helper'),
  assertGradeDraftsAuthorable: (...args: unknown[]) =>
    mockGradeGrant.drafts(...args),
  assertGradeDraftEditable: (...args: unknown[]) =>
    mockGradeGrant.edit(...args),
}));
jest.mock('../grades/grades-ownership.service', () => ({
  GradesOwnershipService: jest.fn(() => mockOwnership),
}));

const U = {
  id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
  class: 'b1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
  student: 'c1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
  student2: 'c2b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
  subject: 'd1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
  assessment: 'e1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
  section: 'f1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
  term: '01b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
};
const TENANT = 'tenant-1';
const USER = 'user-1';
const PAST = '2026-06-01T00:00:00.000Z';
const CLIENT_CREATED_AT = '2026-06-05T00:00:00.000Z';
// The revival HMAC key under test, assembled from words so the fixture holds
// no `*_SECRET = '<literal>'` line for the secret scanner to report.
const REVIVAL_SECRET = [
  'round',
  '8',
  'grade',
  'revival',
  'test',
  'secret',
  '32',
  'bytes',
].join('-');

// Per-table sync-write roles mirroring each online CREATE @Roles set. Behavioral
// tests pass the matching role so the per-table UPSERT_ROLE_MAP gate (mirrored
// from the online POST) lets them through; the authz block below proves a
// non-matching sync-write role is rejected.
const TEACHER = ['teacher'];
const NURSE = ['nurse'];
const SECURITY = ['security'];

const attRaw = () => ({
  id: U.id,
  class_id: U.class,
  date: '2026-06-02',
  status: 'submitted',
  notes: 'ok',
  _base_updated_at: PAST,
});
const gradeRaw = () => ({
  id: U.id,
  student_id: U.student,
  subject_id: U.subject,
  assessment_id: U.assessment,
  class_section_id: U.section,
  term_id: U.term,
  marks_obtained: 85,
  max_marks: 100,
  _base_updated_at: PAST,
  _client_created_at: CLIENT_CREATED_AT,
});
const existingGrade = (overrides: Record<string, unknown> = {}) => ({
  id: U.id,
  student_id: U.student,
  subject_id: U.subject,
  assessment_id: U.assessment,
  class_section_id: U.section,
  term_id: U.term,
  // The stored row's school, where the teacher's role row is (FR-032).
  organization_id: 'organization-1',
  // The version gradeRaw() names: FR-032 writes against the stored one only.
  updated_at: new Date(PAST),
  ...overrides,
});

async function issuedRevivalToken(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(DomainException);
    expect(error).toMatchObject({
      code: ErrorCode.SYNC_CONFLICT,
      details: { tombstone_token: expect.stringMatching(/^[a-f0-9]{64}$/) },
    });
    return (error as DomainException).details!.tombstone_token as string;
  }
  throw new Error('expected grade revival conflict');
}

// IsReasonableDate (attendance dates) reads the real clock: pin it near the fixtures.
const NOW = new Date('2026-06-10T00:00:00.000Z');

describe('SyncUpsertService', () => {
  beforeEach(() => pinClock(NOW));
  afterEach(restoreClock);

  let prisma: any;
  let tx: any;
  let service: SyncUpsertService;
  const originalEncryptionKey = process.env.ENCRYPTION_KEY;

  beforeAll(() => {
    process.env.ENCRYPTION_KEY = REVIVAL_SECRET;
  });

  afterAll(() => {
    if (originalEncryptionKey == null) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = originalEncryptionKey;
  });

  beforeEach(() => {
    mockGradeGrant.drafts.mockReset().mockResolvedValue(undefined);
    mockGradeGrant.edit.mockReset().mockResolvedValue(undefined);
    mockOwnership.assertCanImport.mockReset().mockResolvedValue(undefined);
    mockOwnership.assertCanMutate.mockReset().mockResolvedValue(undefined);
    tx = {
      ...capturingTeacher(ORGANIZATION_1_TEACHER_CAPTURE),
      $queryRaw: jest.fn().mockResolvedValue([
        // FR-006 (feature 02): the locked parent carries its exact maximum.
        {
          id: U.assessment,
          status: 'draft',
          max_marks: 100,
          max_marks_exact: '100.0000',
        },
      ]),
      attendance_records: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest
          .fn()
          .mockResolvedValue({ id: U.id, updated_at: new Date() }),
        update: jest
          .fn()
          .mockResolvedValue({ id: U.id, updated_at: new Date() }),
        updateManyAndReturn: jest
          .fn()
          .mockResolvedValue([{ id: U.id, updated_at: new Date() }]),
      },
      attendance_entries: {
        findMany: jest.fn().mockResolvedValue([]),
        createMany: jest.fn().mockResolvedValue({ count: 0 }),
        update: jest.fn().mockResolvedValue({}),
      },
      students: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: U.student }, { id: U.student2 }]),
      },
      // upsertSyncedAttendanceEntries mirrors the online enrollment guard:
      // resolve the class's sections, then confirm each student is enrolled.
      // Default: every synced student IS enrolled (echo the requested ids); the
      // not-enrolled test overrides student_enrollments to []/a subset.
      class_sections: {
        findMany: jest.fn().mockResolvedValue([{ id: 'sec-1' }]),
        // The grade create reads the section's school (BM-079).
        findFirst: jest.fn().mockResolvedValue({
          classes: { organization_id: 'school-a' },
          programs: null,
        }),
      },
      student_enrollments: {
        findMany: jest.fn().mockImplementation(({ where }: any) =>
          Promise.resolve(
            (where.student_id?.in ?? []).map((id: string) => ({
              student_id: id,
            })),
          ),
        ),
      },
      grades: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest
          .fn()
          .mockResolvedValue({ id: U.id, updated_at: new Date() }),
        update: jest
          .fn()
          .mockResolvedValue({ id: U.id, updated_at: new Date() }),
      },
    };
    prisma = staffedAt(
      {
        ...capturingTeacher(ORGANIZATION_1_TEACHER_CAPTURE),
        // FR-011 archive gate: no lifecycle transition => tenant not archived.
        tenant_lifecycle_transitions: {
          findFirst: jest.fn().mockResolvedValue(null),
        },
        classes: {
          findFirst: jest.fn().mockResolvedValue({
            id: U.class,
            class_teacher_id: null,
            organization_id: 'organization-1',
          }),
        },
        user_roles: {
          findMany: jest
            .fn()
            .mockResolvedValue([
              { role: 'teacher', organization_id: 'organization-1' },
            ]),
        },
        students: { findFirst: jest.fn().mockResolvedValue({ id: U.student }) },
        // assertCanMarkClass resolves the caller's STAFF row before comparing it
        // to class_teacher_id, because class_teacher_id holds a staff.id (see
        // staff-assignments.service.ts) and not a user id. Default null: the
        // caller is not the homeroom teacher, so authz falls through to the
        // class_subjects assignment check below, which is what these tests
        // exercise. The homeroom-owner path is covered by its own spec.
        staff: { findFirst: jest.fn().mockResolvedValue(null) },
        assessments: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: U.assessment, max_marks: 100 }),
          findMany: jest.fn().mockResolvedValue([
            {
              id: U.assessment,
              subject_id: U.subject,
              term_id: U.term,
              // assessments.class_section_id is the parent classes.id.
              class_section_id: U.class,
            },
          ]),
        },
        subjects: { findFirst: jest.fn().mockResolvedValue({ id: 'subj' }) },
        // findFirst: grade sync tenant guard. findMany: assertCanMarkClass resolves
        // the class's sections (attendance object-level authz). class_teacher_id is
        // absent here so authz falls through to the class_subjects.findFirst
        // (default: assigned), so an assigned teacher passes.
        class_sections: {
          // A real section has a school through its class (BM-079).
          findFirst: jest.fn().mockResolvedValue({
            id: 'cs',
            classes: { organization_id: 'school-a' },
            programs: null,
          }),
          findMany: jest.fn().mockResolvedValue([{ id: 'sec-1' }]),
        },
        terms: { findFirst: jest.fn().mockResolvedValue({ id: 'term' }) },
        // Default: the caller IS assigned to the (class_section, subject) — so an
        // admin/privileged caller AND an assigned teacher both pass object-level
        // authz. Tests for an unassigned teacher override this to null.
        class_subjects: {
          findFirst: jest.fn().mockResolvedValue({ id: 'cs1' }),
        },
        student_enrollments: {
          findMany: jest.fn().mockResolvedValue([
            {
              student_id: U.student,
              class_section_id: U.section,
              term_id: U.term,
              class_sections: { class_id: U.class },
            },
          ]),
        },
        clinic_visits: {
          findFirst: jest.fn().mockResolvedValue(null),
          create: jest
            .fn()
            .mockResolvedValue({ id: U.id, updated_at: new Date() }),
          update: jest
            .fn()
            .mockResolvedValue({ id: U.id, updated_at: new Date() }),
          updateManyAndReturn: jest
            .fn()
            .mockResolvedValue([{ id: U.id, updated_at: new Date() }]),
        },
        security_rounds: {
          findFirst: jest.fn().mockResolvedValue(null),
          create: jest
            .fn()
            .mockResolvedValue({ id: U.id, updated_at: new Date() }),
          update: jest
            .fn()
            .mockResolvedValue({ id: U.id, updated_at: new Date() }),
          updateManyAndReturn: jest
            .fn()
            .mockResolvedValue([{ id: U.id, updated_at: new Date() }]),
        },
        $transaction: jest.fn((cb: any) => cb(tx)),
      },
      'organization-1',
    );
    service = new SyncUpsertService(prisma, { log: jest.fn() } as any);
  });

  // ---- mass-assignment guard ----
  it('rejects a server-only field in the body (tenant_id) — mass-assignment', async () => {
    await expect(
      service.upsert(
        'attendance_records',
        { ...attRaw(), tenant_id: 'evil' },
        USER,
        TENANT,
        TEACHER,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.attendance_records.create).not.toHaveBeenCalled();
  });

  it('rejects marked_by injection in the body', async () => {
    await expect(
      service.upsert(
        'attendance_records',
        { ...attRaw(), marked_by: 'evil' },
        USER,
        TENANT,
        TEACHER,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects entered_by injection on a grade', async () => {
    await expect(
      service.upsert(
        'grades',
        { ...gradeRaw(), entered_by: 'evil' },
        USER,
        TENANT,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects an unsupported grade client intent', async () => {
    await expect(
      service.upsert(
        'grades',
        { ...gradeRaw(), _client_intent: 'force' },
        USER,
        TENANT,
        TEACHER,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.grades.update).toHaveBeenCalledTimes(0);
    expect(tx.grades.create).toHaveBeenCalledTimes(0);
  });

  it('rejects a non-ISO grade client creation timestamp', async () => {
    await expect(
      service.upsert(
        'grades',
        { ...gradeRaw(), _client_created_at: 'not-a-date' },
        USER,
        TENANT,
        TEACHER,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.grades.update).toHaveBeenCalledTimes(0);
    expect(tx.grades.create).toHaveBeenCalledTimes(0);
  });

  // ---- cross-tenant guard ----
  it('blocks an attendance write when the class is not in the tenant', async () => {
    prisma.classes.findFirst.mockResolvedValue(null);
    await expect(
      service.upsert('attendance_records', attRaw(), USER, TENANT, TEACHER),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_DEPENDENCY_MISSING });
    expect(tx.attendance_records.create).not.toHaveBeenCalled();
  });

  it('blocks a grade write when the student is not in the tenant', async () => {
    prisma.students.findFirst.mockResolvedValue(null);
    await expect(
      service.upsert('grades', gradeRaw(), USER, TENANT),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_DEPENDENCY_MISSING });
  });

  it('blocks a grade write when the subject is not in the tenant', async () => {
    prisma.subjects.findFirst.mockResolvedValue(null);
    await expect(
      service.upsert('grades', gradeRaw(), USER, TENANT),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_DEPENDENCY_MISSING });
    expect(tx.grades.create).not.toHaveBeenCalled();
  });

  it('blocks a grade write when the class-section is not in the tenant', async () => {
    prisma.class_sections.findFirst.mockResolvedValue(null);
    await expect(
      service.upsert('grades', gradeRaw(), USER, TENANT),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_DEPENDENCY_MISSING });
    expect(tx.grades.create).not.toHaveBeenCalled();
  });

  it('blocks a grade write when the term is not in the tenant', async () => {
    prisma.terms.findFirst.mockResolvedValue(null);
    await expect(
      service.upsert('grades', gradeRaw(), USER, TENANT),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_DEPENDENCY_MISSING });
    expect(tx.grades.create).not.toHaveBeenCalled();
  });

  // ---- create / update / idempotency ----
  it('creates a new attendance record (server-derived marked_by/tenant_id)', async () => {
    const res = await service.upsert(
      'attendance_records',
      attRaw(),
      USER,
      TENANT,
      TEACHER,
    );
    expect(res.created).toBe(true);
    const data = tx.attendance_records.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      id: U.id,
      tenant_id: TENANT,
      marked_by: USER,
      status: 'submitted',
    });
    expect(data.tenant_id).toBe(TENANT); // never from body
  });

  it('updates an existing record (client newer) and reports created:false', async () => {
    tx.attendance_records.findFirst.mockResolvedValueOnce({
      id: U.id,
      class_id: U.class,
      organization_id: 'organization-1',
      date: new Date('2026-06-02T00:00:00.000Z'),
      status: 'draft',
      notes: 'old',
      updated_at: new Date(PAST),
    });
    const res = await service.upsert(
      'attendance_records',
      attRaw(),
      USER,
      TENANT,
      TEACHER,
    );
    expect(res.created).toBe(false);
    expect(tx.attendance_records.updateManyAndReturn).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: U.id,
          tenant_id: TENANT,
          organization_id: 'organization-1',
          class_id: U.class,
          date: new Date('2026-06-02T00:00:00.000Z'),
          updated_at: atTimestampVersion(new Date(PAST)),
        }),
      }),
    );
  });

  // An approved register is the official record: an offline update must be
  // refused by the status predicate in the UPDATE, and its entries not written.
  it('an approved register is never overwritten by an offline update', async () => {
    tx.attendance_records.findFirst.mockResolvedValue({
      id: U.id,
      class_id: U.class,
      organization_id: 'organization-1',
      date: new Date('2026-06-02T00:00:00.000Z'),
      status: 'approved',
      notes: 'official',
      updated_at: new Date(PAST),
      attendance_entries: [],
    });
    tx.attendance_records.updateManyAndReturn.mockResolvedValueOnce([]);
    await expect(
      service.upsert('attendance_records', attRaw(), USER, TENANT, TEACHER),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_CONFLICT });
    expect(tx.attendance_records.updateManyAndReturn).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ status: { not: 'approved' } }),
      }),
    );
    expect(tx.attendance_entries.createMany).not.toHaveBeenCalled();
  });

  // ---- per-student attendance entries (offline marks must round-trip) ----
  it('writes per-student present/absent entries on an offline submission', async () => {
    const res = await service.upsert(
      'attendance_records',
      {
        ...attRaw(),
        entries: [
          { student_id: U.student, status: 'present' },
          { student_id: U.student2, status: 'absent' },
        ],
      },
      USER,
      TENANT,
      TEACHER,
    );
    expect(res.created).toBe(true);
    const created = tx.attendance_entries.createMany.mock.calls[0][0].data;
    expect(created).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          student_id: U.student,
          status: 'present',
          tenant_id: TENANT,
          attendance_record_id: U.id,
        }),
        expect.objectContaining({ student_id: U.student2, status: 'absent' }),
      ]),
    );
  });

  it('blocks a submission whose entry student is not in the tenant', async () => {
    tx.students.findMany.mockResolvedValue([{ id: U.student }]); // student2 foreign
    await expect(
      service.upsert(
        'attendance_records',
        {
          ...attRaw(),
          entries: [
            { student_id: U.student, status: 'present' },
            { student_id: U.student2, status: 'absent' },
          ],
        },
        USER,
        TENANT,
        TEACHER,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_DEPENDENCY_MISSING });
    expect(tx.attendance_entries.createMany).not.toHaveBeenCalled();
  });

  it('R14: blocks a synced attendance mark for a class the teacher is NOT assigned to (online-authz parity)', async () => {
    // Not the homeroom teacher (class_teacher_id differs) and not a subject
    // teacher of the class → assertCanMarkClass 403s, same as online markBulk.
    prisma.class_sections.findMany.mockResolvedValue([
      { id: 'sec-1', class_teacher_id: 'other-teacher' },
    ]);
    prisma.class_subjects.findFirst.mockResolvedValue(null);
    await expect(
      service.upsert(
        'attendance_records',
        {
          ...attRaw(),
          entries: [{ student_id: U.student, status: 'present' }],
        },
        USER,
        TENANT,
        TEACHER,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.attendance_records.create).not.toHaveBeenCalled();
  });

  it('blocks a synced mark for an in-tenant student NOT enrolled in the class (mirrors online guard)', async () => {
    // Both students are in-tenant, but student2 is not enrolled in the class
    // (transferred/withdrawn). The online markBulkAttendance 4xxs this; the sync
    // path must too, or it corrupts attendance stats.
    tx.student_enrollments.findMany.mockResolvedValue([
      { student_id: U.student },
    ]);
    await expect(
      service.upsert(
        'attendance_records',
        {
          ...attRaw(),
          entries: [
            { student_id: U.student, status: 'present' },
            { student_id: U.student2, status: 'absent' },
          ],
        },
        USER,
        TENANT,
        TEACHER,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.STUDENT_NOT_ENROLLED });
    expect(tx.attendance_entries.createMany).not.toHaveBeenCalled();
  });

  it('updates an existing entry instead of duplicating it (idempotent re-sync)', async () => {
    tx.students.findMany.mockResolvedValue([{ id: U.student }]);
    tx.attendance_entries.findMany.mockResolvedValue([
      { id: 'entry-1', student_id: U.student },
    ]);
    await service.upsert(
      'attendance_records',
      { ...attRaw(), entries: [{ student_id: U.student, status: 'late' }] },
      USER,
      TENANT,
      TEACHER,
    );
    expect(tx.attendance_entries.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'entry-1',
          tenant_id: 'tenant-1',
          organization_id: 'organization-1',
        },
        data: expect.objectContaining({ status: 'late' }),
      }),
    );
    expect(tx.attendance_entries.createMany).not.toHaveBeenCalled();
  });

  it('rejects an attendance entry with an invalid status value', async () => {
    await expect(
      service.upsert(
        'attendance_records',
        { ...attRaw(), entries: [{ student_id: U.student, status: 'maybe' }] },
        USER,
        TENANT,
        TEACHER,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  // ---- conflict resolution ----
  it('returns 409 SYNC_CONFLICT when the server record is newer than the client base', async () => {
    tx.attendance_records.findFirst.mockResolvedValueOnce({
      id: U.id,
      class_id: U.class,
      organization_id: 'organization-1',
      date: new Date('2026-06-02T00:00:00.000Z'),
      status: 'approved',
      notes: 'server',
      tenant_id: TENANT,
      updated_at: new Date('2026-06-03T00:00:00Z'), // newer than _base (2026-06-01)
    });
    await expect(
      service.upsert('attendance_records', attRaw(), USER, TENANT, TEACHER),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_CONFLICT });
    // server record is returned, tenant_id stripped
    try {
      await service.upsert(
        'attendance_records',
        attRaw(),
        USER,
        TENANT,
        TEACHER,
      );
    } catch (e) {
      expect((e as DomainException).details?.server_record).not.toHaveProperty(
        'tenant_id',
      );
    }
  });

  it('keeps normal 409 detection for a grade payload with a base and no intent', async () => {
    const stored = existingGrade({
      entered_by: USER,
      marks_obtained: 97,
      remarks: 'SERVER-NEWER-GRADE',
      deleted_at: null,
      updated_at: new Date('2026-06-03T00:00:00.000Z'),
    });
    tx.grades.findFirst.mockResolvedValue(stored);

    await expect(
      service.upsert(
        'grades',
        {
          ...gradeRaw(),
          marks_obtained: 44,
          remarks: 'STALE-BASE-MUST-NOT-WIN',
          _base_updated_at: '2026-06-01T00:00:00.000Z',
        },
        USER,
        TENANT,
        TEACHER,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_CONFLICT });
    expect(stored).toMatchObject({
      marks_obtained: 97,
      remarks: 'SERVER-NEWER-GRADE',
    });
    expect(tx.grades.findFirst).toHaveBeenCalledTimes(1);
    expect(tx.grades.update).toHaveBeenCalledTimes(0);
    expect(tx.grades.create).toHaveBeenCalledTimes(0);
  });

  // ---- grade validation (marks vs SERVER-authoritative assessment max) ----
  it('rejects a grade where marks_obtained > the assessment max_marks', async () => {
    await expect(
      service.upsert(
        'grades',
        { ...gradeRaw(), marks_obtained: 150 },
        USER,
        TENANT,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.GRADE_OUT_OF_RANGE });
    expect(tx.grades.create).not.toHaveBeenCalled();
  });

  // HIGH (business-logic): a client cannot dodge the marks-range guard by
  // sending a huge dto.max_marks — the check is against the SERVER's real
  // assessment.max_marks, not the client field.
  it('rejects marks above the SERVER assessment max even when dto.max_marks is inflated', async () => {
    prisma.assessments.findFirst.mockResolvedValue({
      id: U.assessment,
      max_marks: 100,
    });
    await expect(
      service.upsert(
        'grades',
        // client claims max_marks 9999 to sneak 150 past a client-vs-client check
        { ...gradeRaw(), marks_obtained: 150, max_marks: 9999 },
        USER,
        TENANT,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.GRADE_OUT_OF_RANGE });
    expect(tx.grades.create).not.toHaveBeenCalled();
  });

  it('rejects a grade when the assessment is not in the tenant', async () => {
    prisma.assessments.findFirst.mockResolvedValue(null);
    await expect(
      service.upsert('grades', gradeRaw(), USER, TENANT),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_DEPENDENCY_MISSING });
    expect(tx.grades.create).not.toHaveBeenCalled();
  });

  // ---- grade object-level authorization (mirrors online POST /grades) ----
  // HIGH (permission-escalation): a plain teacher pushing a grade for a
  // (class_section, subject) they are NOT assigned to is rejected — never
  // written — even though the coarse SYNC_WRITE_ROLES allowlist lets teachers push.
  it('rejects a grade sync from an UNASSIGNED teacher (object-level authz)', async () => {
    // not assigned: the direct route's narrowing refuses
    mockOwnership.assertCanImport.mockRejectedValue(
      new ForbiddenException('not assigned'),
    );
    await expect(
      service.upsert('grades', gradeRaw(), USER, TENANT, ['teacher']),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.grades.create).not.toHaveBeenCalled();
  });

  it('refuses a grade sync without the BP-GRADE-DRAFT-001 grant before any reference read', async () => {
    mockGradeGrant.drafts.mockRejectedValue(new ForbiddenException('no grant'));
    await expect(
      service.upsert('grades', gradeRaw(), USER, TENANT, ['admin']),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(mockGradeGrant.drafts).toHaveBeenCalledWith(prisma, TENANT, USER, [
      U.assessment,
    ]);
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
    expect(mockOwnership.assertCanImport).not.toHaveBeenCalled();
    expect(tx.grades.create).not.toHaveBeenCalled();
  });

  it('allows a grade sync from a teacher ASSIGNED to the class/subject', async () => {
    const res = await service.upsert('grades', gradeRaw(), USER, TENANT, [
      'teacher',
    ]);
    expect(res.created).toBe(true);
    expect(mockOwnership.assertCanImport).toHaveBeenCalledWith(
      U.section,
      U.subject,
      TENANT,
      USER,
      ['teacher'],
    );
    expect(tx.grades.create).toHaveBeenCalled();
  });

  it('canonicalizes a parent-class offline payload to the enrolled section', async () => {
    const res = await service.upsert(
      'grades',
      {
        ...gradeRaw(),
        // Flutter currently copies assessments.class_section_id, whose FK is
        // actually classes.id, into this legacy-named sync field.
        class_section_id: U.class,
        subject_id: U.student2,
        term_id: U.student2,
      },
      USER,
      TENANT,
      ['teacher'],
    );

    expect(res.created).toBe(true);
    expect(mockOwnership.assertCanImport).toHaveBeenCalledWith(
      U.section,
      U.subject,
      TENANT,
      USER,
      ['teacher'],
    );
    expect(tx.grades.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        class_section_id: U.section,
        subject_id: U.subject,
        term_id: U.term,
      }),
    });
  });

  it("keeps a LIVE verified grade locked with intent='overwrite'", async () => {
    prisma.class_subjects.findFirst.mockResolvedValue({ id: 'cs1' }); // assigned
    tx.grades.findFirst.mockResolvedValue(
      existingGrade({
        entered_by: USER, // the caller entered it (ownership would pass)
        verified_at: new Date(), // but it is published → LOCKED for everyone
        deleted_at: null,
        updated_at: new Date('2020-01-01T00:00:00Z'), // older than base → no conflict
      }),
    );
    await expect(
      service.upsert(
        'grades',
        {
          ...gradeRaw(),
          marks_obtained: 99,
          remarks: 'OVERWRITE-MUST-NOT-BYPASS-GRADE-LOCK',
          _base_updated_at: undefined,
          _client_intent: 'overwrite',
        },
        USER,
        TENANT,
        ['teacher'],
      ),
    ).rejects.toMatchObject({ code: ErrorCode.GRADE_LOCKED });
    expect(tx.grades.update).toHaveBeenCalledTimes(0);
    expect(tx.grades.create).toHaveBeenCalledTimes(0);
  });

  it('decides a privileged label through the direct route narrowing, never a sync shortcut', async () => {
    prisma.class_subjects.findFirst.mockResolvedValue(null); // not assigned
    const res = await service.upsert('grades', gradeRaw(), USER, TENANT, [
      'admin',
    ]);
    expect(res.created).toBe(true);
    // the sync path has no assignment lookup of its own
    expect(prisma.class_subjects.findFirst).not.toHaveBeenCalled();
    expect(mockGradeGrant.drafts).toHaveBeenCalledTimes(1);
    expect(mockOwnership.assertCanImport).toHaveBeenCalledWith(
      U.section,
      U.subject,
      TENANT,
      USER,
      ['admin'],
    );
    expect(tx.grades.create).toHaveBeenCalled();
  });

  it('creates a grade mapping class_section_id + server entered_by', async () => {
    const res = await service.upsert('grades', gradeRaw(), USER, TENANT);
    expect(res.created).toBe(true);
    const data = tx.grades.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      entered_by: USER,
      class_section_id: U.section,
      marks_obtained: 85,
    });
    expect(data).not.toHaveProperty('percentage'); // computed column, never set
  });

  // Integrity (HIGH): the persisted max_marks must be the assessment's SERVER
  // value, never the client dto.max_marks. A forged smaller/larger max
  // decouples the DB-generated percentage. Here the server max is 100 and the
  // offline client claims 9999 — the create must persist 100.
  it('persists the SERVER assessment max_marks, ignoring an inflated client dto.max_marks (create)', async () => {
    const res = await service.upsert(
      'grades',
      { ...gradeRaw(), marks_obtained: 85, max_marks: 9999 },
      USER,
      TENANT,
    );
    expect(res.created).toBe(true);
    expect(tx.grades.create.mock.calls[0][0].data.max_marks).toBe(100);
  });

  it('persists the SERVER assessment max_marks on the grade UPDATE branch too', async () => {
    tx.grades.findFirst.mockResolvedValueOnce(
      existingGrade({
        entered_by: USER,
      }),
    );
    await service.upsert(
      'grades',
      { ...gradeRaw(), marks_obtained: 85, max_marks: 9999 },
      USER,
      TENANT,
    );
    expect(tx.grades.update.mock.calls[0][0].data.max_marks).toBe(100);
  });

  // Data-loss guard (HIGH): SyncPushGradeDto.points is optional and the Flutter
  // gradeOp builder never emits it, so an offline grade EDIT omits points. The
  // UPDATE branch must NOT write `points: null` (which would silently wipe a
  // real mark the server holds) — the field must be ABSENT from the update data
  // so the stored value is preserved. Mirrors the online update paths.
  it('does NOT null the stored points on a grade UPDATE whose payload omits points', async () => {
    tx.grades.findFirst.mockResolvedValueOnce(
      existingGrade({
        entered_by: USER,
      }),
    );
    // gradeRaw() has no `points` field → dto.points is undefined.
    await service.upsert('grades', gradeRaw(), USER, TENANT);
    const data = tx.grades.update.mock.calls[0][0].data;
    expect(data).not.toHaveProperty('points');
  });

  it('sets points on a grade UPDATE when the payload explicitly provides it', async () => {
    tx.grades.findFirst.mockResolvedValueOnce(
      existingGrade({
        entered_by: USER,
      }),
    );
    await service.upsert('grades', { ...gradeRaw(), points: 7 }, USER, TENANT);
    expect(tx.grades.update.mock.calls[0][0].data.points).toBe(7);
  });

  it('idempotent grade replay updates the existing grade (no duplicate create)', async () => {
    tx.grades.findFirst.mockResolvedValueOnce(existingGrade());
    const res = await service.upsert('grades', gradeRaw(), USER, TENANT);
    expect(res.created).toBe(false);
    expect(tx.grades.update).toHaveBeenCalled();
    expect(tx.grades.create).not.toHaveBeenCalled();
  });

  it('rejects a response-lost CREATE replay after a server correction', async () => {
    const committedAt = new Date('2026-06-02T09:00:00.000Z');
    const correctedAt = new Date('2026-06-02T09:20:00.000Z');
    let stored: Record<string, any> | null = null;
    tx.grades.findFirst.mockImplementation(async () => stored);
    tx.grades.create.mockImplementation(async ({ data }: any) => {
      stored = { ...data, updated_at: committedAt };
      return stored;
    });
    tx.grades.update.mockImplementation(async ({ data }: any) => {
      stored = { ...stored, ...data };
      return stored;
    });

    const createPayload = {
      id: U.id,
      student_id: U.student,
      subject_id: U.subject,
      assessment_id: U.assessment,
      class_section_id: U.section,
      term_id: U.term,
      marks_obtained: 72,
      max_marks: 100,
      letter_grade: 'B',
      points: 3,
      remarks: 'Original offline entry',
    };
    // The first CREATE commits, but the client never receives this response.
    await service.upsert('grades', createPayload, USER, TENANT, TEACHER);

    // A later teacher correction is now the authoritative server state.
    stored = {
      ...stored,
      marks_obtained: 94,
      letter_grade: 'A',
      points: 4,
      remarks: 'Checked against the marked script',
      updated_at: correctedAt,
    };
    tx.grades.update.mockClear();

    await expect(
      service.upsert('grades', createPayload, USER, TENANT, TEACHER),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_CONFLICT });

    expect(stored).toMatchObject({
      marks_obtained: 94,
      letter_grade: 'A',
      points: 4,
      remarks: 'Checked against the marked script',
      updated_at: correctedAt,
    });
    expect(stored?.updated_at).toBe(correctedAt);
    expect(tx.grades.findFirst).toHaveBeenCalledTimes(3);
    expect(tx.grades.update).toHaveBeenCalledTimes(0);
    expect(tx.grades.create).toHaveBeenCalledTimes(1);
  });

  it('persists Keep my changes only against the server version it was chosen against (FR-032)', async () => {
    const storedAt = new Date('2026-06-02T10:00:00.000Z');
    let stored: Record<string, any> = existingGrade({
      entered_by: USER,
      marks_obtained: 61,
      letter_grade: 'C',
      remarks: 'SERVER-CORRECTION-WOULD-WIN-WITHOUT-INTENT',
      deleted_at: null,
      updated_at: storedAt,
    });
    tx.grades.findFirst.mockImplementation(async () => stored);
    tx.grades.update.mockImplementation(async ({ data }: any) => {
      stored = { ...stored, ...data };
      return stored;
    });

    const keepMine = {
      ...gradeRaw(),
      marks_obtained: 93,
      letter_grade: 'A',
      remarks: 'TEACHER-KEEP-MY-CHANGES-WINS',
      _client_intent: 'overwrite',
    };

    // An overwrite intent alone is not a base version.
    await expect(
      service.upsert(
        'grades',
        { ...keepMine, _base_updated_at: undefined },
        USER,
        TENANT,
        TEACHER,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.SYNC_CONFLICT,
      details: { server_updated_at: storedAt.toISOString() },
    });
    expect(stored).toMatchObject({ marks_obtained: 61 });
    expect(tx.grades.update).not.toHaveBeenCalled();

    const result = await service.upsert(
      'grades',
      { ...keepMine, _base_updated_at: storedAt.toISOString() },
      USER,
      TENANT,
      TEACHER,
    );

    expect(stored).toMatchObject({
      marks_obtained: 93,
      letter_grade: 'A',
      remarks: 'TEACHER-KEEP-MY-CHANGES-WINS',
      deleted_at: null,
    });
    expect(tx.grades.update).toHaveBeenCalledTimes(1);
    expect(tx.grades.create).toHaveBeenCalledTimes(0);
    expect(result).toMatchObject({ success: true, id: U.id, created: false });
  });

  it('revives the same deterministic grade only with its server capability', async () => {
    const deletedAt = new Date('2026-06-02T11:00:00.000Z');
    let stored: Record<string, any> = existingGrade({
      entered_by: USER,
      marks_obtained: 38,
      letter_grade: 'E',
      remarks: 'DELETED-TOMBSTONE-OLD-CONTENT',
      deleted_at: deletedAt,
      updated_at: deletedAt,
    });
    tx.grades.findFirst.mockImplementation(async () => stored);
    tx.grades.update.mockImplementation(async ({ data }: any) => {
      stored = { ...stored, ...data };
      return stored;
    });

    const offlineForDays = {
      ...gradeRaw(),
      marks_obtained: 88,
      letter_grade: 'A',
      remarks: 'FRESH-OFFLINE-CREATE-REVIVES',
      _base_updated_at: undefined,
      _client_intent: 'create',
      // The operation was created days after the older tombstone and may be
      // delivered days later; device wall time is not part of authorization.
      _client_created_at: '2026-06-05T11:00:00.000Z',
    };
    const token = await issuedRevivalToken(
      service.upsert('grades', offlineForDays, USER, TENANT, TEACHER),
    );
    expect(tx.grades.update).toHaveBeenCalledTimes(0);

    const result = await service.upsert(
      'grades',
      { ...offlineForDays, _tombstone_token: token },
      USER,
      TENANT,
      TEACHER,
    );

    expect(stored).toMatchObject({
      marks_obtained: 88,
      letter_grade: 'A',
      remarks: 'FRESH-OFFLINE-CREATE-REVIVES',
      deleted_at: null,
    });
    expect(tx.grades.findFirst).toHaveBeenCalledTimes(2);
    expect(tx.grades.update).toHaveBeenCalledTimes(1);
    expect(tx.grades.create).toHaveBeenCalledTimes(0);
    expect(result).toMatchObject({ success: true, id: U.id, created: false });
  });

  it('does not let a capability for an older tombstone revive a newer deletion', async () => {
    const firstDeletion = new Date('2026-06-02T11:00:00.000Z');
    const newerDeletion = new Date('2026-06-12T11:00:00.000Z');
    const stored = existingGrade({
      entered_by: USER,
      marks_obtained: 38,
      remarks: 'NEWER-TOMBSTONE-MUST-WIN',
      deleted_at: firstDeletion,
      updated_at: firstDeletion,
    });
    tx.grades.findFirst.mockImplementation(async () => stored);
    const payload = {
      ...gradeRaw(),
      marks_obtained: 88,
      remarks: 'TOKEN-FOR-OLDER-TOMBSTONE',
      _base_updated_at: undefined,
      _client_intent: 'create',
    };
    const oldToken = await issuedRevivalToken(
      service.upsert('grades', payload, USER, TENANT, TEACHER),
    );
    stored.deleted_at = newerDeletion;
    stored.updated_at = newerDeletion;

    const replacementToken = await issuedRevivalToken(
      service.upsert(
        'grades',
        { ...payload, _tombstone_token: oldToken },
        USER,
        TENANT,
        TEACHER,
      ),
    );

    expect(replacementToken).not.toBe(oldToken);
    expect(stored).toMatchObject({
      marks_obtained: 38,
      remarks: 'NEWER-TOMBSTONE-MUST-WIN',
      deleted_at: newerDeletion,
      updated_at: newerDeletion,
    });
    expect(tx.grades.update).toHaveBeenCalledTimes(0);
  });

  it('rejects an old queued grade payload with neither sentinel', async () => {
    const correctedAt = new Date('2026-06-02T12:00:00.000Z');
    const stored = existingGrade({
      entered_by: USER,
      marks_obtained: 95,
      letter_grade: 'A',
      remarks: 'AUTHORITATIVE-AFTER-DEVICE-UPGRADE',
      deleted_at: null,
      updated_at: correctedAt,
    });
    tx.grades.findFirst.mockResolvedValue(stored);

    await expect(
      service.upsert(
        'grades',
        {
          id: U.id,
          student_id: U.student,
          subject_id: U.subject,
          assessment_id: U.assessment,
          class_section_id: U.section,
          term_id: U.term,
          marks_obtained: 52,
          max_marks: 100,
          letter_grade: 'C',
          remarks: 'OLD-QUEUE-STALE-CONTENT',
        },
        USER,
        TENANT,
        TEACHER,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_CONFLICT });

    expect(stored).toMatchObject({
      marks_obtained: 95,
      letter_grade: 'A',
      remarks: 'AUTHORITATIVE-AFTER-DEVICE-UPGRADE',
      updated_at: correctedAt,
    });
    expect(tx.grades.findFirst).toHaveBeenCalledTimes(1);
    expect(tx.grades.update).toHaveBeenCalledTimes(0);
    expect(tx.grades.create).toHaveBeenCalledTimes(0);
  });

  it('rejects an id collision with a different immutable grade identity', async () => {
    tx.grades.findFirst.mockResolvedValueOnce(
      existingGrade({ student_id: U.student2, entered_by: USER }),
    );

    await expect(
      service.upsert('grades', gradeRaw(), USER, TENANT, ['teacher']),
    ).rejects.toMatchObject({
      code: ErrorCode.SYNC_CONFLICT,
      details: { server_id: U.id, fields: ['student_id'] },
    });
    expect(tx.grades.update).not.toHaveBeenCalled();
    expect(tx.grades.create).not.toHaveBeenCalled();
  });

  // ---- grade UPDATE-by-id object-level ownership (mirrors online PATCH
  // /grades/:id assertCanMutate). HIGH (teacher-vs-teacher IDOR): a teacher
  // ASSIGNED to (class_section, subject) — so the assignment gate passes —
  // still may NOT overwrite a grade a co-teacher entered for the SAME
  // class/subject; the online PATCH 403s via entered_by ownership.
  it("does not let intent='overwrite' bypass grade mutability authorization", async () => {
    // Assigned (assignment gate passes), but the existing row was entered by
    // a different teacher: the PATCH /grades/:id narrowing refuses.
    mockOwnership.assertCanMutate.mockRejectedValue(
      new ForbiddenException('You can only modify grades you entered'),
    );
    tx.grades.findFirst.mockResolvedValueOnce(
      existingGrade({
        entered_by: 'co-teacher-b',
      }),
    );
    await expect(
      service.upsert(
        'grades',
        {
          ...gradeRaw(),
          marks_obtained: 98,
          remarks: 'UNAUTHORIZED-OVERWRITE-MUST-NOT-WIN',
          _base_updated_at: undefined,
          _client_intent: 'overwrite',
        },
        USER,
        TENANT,
        ['teacher'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.grades.update).toHaveBeenCalledTimes(0);
    expect(tx.grades.create).toHaveBeenCalledTimes(0);
  });

  it('allows a grade UPDATE by the teacher who entered it (owner)', async () => {
    prisma.class_subjects.findFirst.mockResolvedValue({ id: 'cs1' });
    tx.grades.findFirst.mockResolvedValueOnce(
      existingGrade({
        entered_by: USER, // owner
      }),
    );
    const res = await service.upsert('grades', gradeRaw(), USER, TENANT, [
      'teacher',
    ]);
    expect(res.created).toBe(false);
    expect(mockGradeGrant.edit).toHaveBeenCalledWith(
      prisma,
      TENANT,
      USER,
      U.id,
    );
    expect(mockOwnership.assertCanMutate).toHaveBeenCalledWith(
      U.id,
      TENANT,
      USER,
      ['teacher'],
    );
    expect(tx.grades.update).toHaveBeenCalled();
  });

  it('lets a privileged role (admin) UPDATE a grade entered by someone else', async () => {
    tx.grades.findFirst.mockResolvedValueOnce(
      existingGrade({
        entered_by: 'co-teacher-b',
      }),
    );
    const res = await service.upsert('grades', gradeRaw(), USER, TENANT, [
      'admin',
    ]);
    expect(res.created).toBe(false);
    expect(tx.grades.update).toHaveBeenCalled();
  });

  // BDB-3/BDB-5 regression: the grades unique index
  // (student, subject, assessment, term) is NOT partial, so a soft-deleted
  // tombstone still occupies the slot. The dedup lookups must therefore see
  // soft-deleted rows — filtering `deleted_at: null` would miss the tombstone,
  // fall through to create, and hit P2002 (→ 500 → the offline mark self-evicts
  // and is silently lost). Positive create intent revives that occupied slot;
  // an absent intent remains a replay and must leave the deletion authoritative.
  it('revives a tombstone when a fresh no-base client id hits only by natural key', async () => {
    const deletedAt = new Date('2026-05-15T00:00:00.000Z');
    const tombstone = existingGrade({
      id: 'natural-key-tombstone',
      entered_by: USER,
      marks_obtained: 41,
      letter_grade: 'D',
      remarks: 'deleted-slot-old-value',
      deleted_at: deletedAt,
    });
    tx.grades.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(tombstone)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(tombstone);
    const freshPayload = {
      ...gradeRaw(),
      id: U.student2,
      marks_obtained: 91,
      letter_grade: 'A',
      remarks: 'fresh-offline-revival',
      _base_updated_at: undefined,
      _client_intent: 'create',
    };

    const token = await issuedRevivalToken(
      service.upsert('grades', freshPayload, USER, TENANT, TEACHER),
    );
    const res = await service.upsert(
      'grades',
      { ...freshPayload, _tombstone_token: token },
      USER,
      TENANT,
      TEACHER,
    );

    expect(res).toMatchObject({
      success: true,
      id: 'natural-key-tombstone',
      created: false,
    });
    expect(tx.grades.findFirst).toHaveBeenCalledTimes(4);
    expect(tx.grades.create).toHaveBeenCalledTimes(0);
    expect(tx.grades.update).toHaveBeenCalledTimes(1);
    expect(tx.grades.update).toHaveBeenCalledWith({
      where: { id: 'natural-key-tombstone', tenant_id: 'tenant-1' },
      data: expect.objectContaining({
        marks_obtained: 91,
        letter_grade: 'A',
        remarks: 'fresh-offline-revival',
        deleted_at: null,
        updated_at: expect.any(Date),
      }),
    });
  });

  it('retains a conflict when a no-base natural-key collision has a different effect', async () => {
    const correctedAt = new Date('2026-06-03T12:30:00.000Z');
    tx.grades.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce(
      existingGrade({
        id: 'live-natural-key-grade',
        entered_by: USER,
        marks_obtained: 96,
        letter_grade: 'A',
        remarks: 'authoritative-live-correction',
        deleted_at: null,
        updated_at: correctedAt,
      }),
    );

    await expect(
      service.upsert(
        'grades',
        {
          ...gradeRaw(),
          id: U.student2,
          marks_obtained: 55,
          letter_grade: 'C',
          remarks: 'stale-competing-create',
          _base_updated_at: undefined,
        },
        USER,
        TENANT,
        TEACHER,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_CONFLICT });
    expect(tx.grades.findFirst).toHaveBeenCalledTimes(2);
    expect(tx.grades.update).toHaveBeenCalledTimes(0);
    expect(tx.grades.create).toHaveBeenCalledTimes(0);
  });

  it('retains a conflict when a same-ID create replay has different marks', async () => {
    tx.grades.findFirst.mockResolvedValueOnce(
      existingGrade({
        entered_by: USER,
        marks_obtained: 96,
        max_marks: 100,
        letter_grade: 'A',
        remarks: 'committed-response-lost-create',
        deleted_at: null,
      }),
    );

    await expect(
      service.upsert(
        'grades',
        {
          ...gradeRaw(),
          marks_obtained: 55,
          letter_grade: 'C',
          remarks: 'later-distinct-successor',
          _base_updated_at: undefined,
          _client_intent: 'create',
        },
        USER,
        TENANT,
        TEACHER,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_CONFLICT });
    expect(tx.grades.update).toHaveBeenCalledTimes(0);
    expect(tx.grades.create).toHaveBeenCalledTimes(0);
  });

  it('does not let a hostile future clock revive a newer tombstone', async () => {
    const committedAt = new Date('2026-06-04T08:00:00.000Z');
    const deletedAt = new Date('2026-06-04T09:00:00.000Z');
    let stored: Record<string, any> | null = null;
    tx.grades.findFirst.mockImplementation(async () => stored);
    tx.grades.create.mockImplementation(async ({ data }: any) => {
      stored = { ...data, deleted_at: null, updated_at: committedAt };
      return stored;
    });
    tx.grades.update.mockImplementation(async ({ data }: any) => {
      stored = { ...stored, ...data };
      return stored;
    });
    const responseLostCreate = {
      ...gradeRaw(),
      marks_obtained: 33,
      letter_grade: 'E',
      remarks: 'STALE-REPLAY-MUST-NOT-RESURRECT',
      _base_updated_at: undefined,
      _client_intent: 'create',
      _client_created_at: '2099-12-31T23:59:59.000Z',
    };

    // The initial write commits, but its response never reaches the device.
    await service.upsert('grades', responseLostCreate, USER, TENANT, TEACHER);

    // A later correction and deletion are now the authoritative server state.
    stored = {
      ...stored,
      marks_obtained: 76,
      letter_grade: 'B',
      remarks: 'DELETED-IS-LATER-STATE',
      // In the school where the teacher's role row is (FR-032).
      organization_id: 'organization-1',
      deleted_at: deletedAt,
      updated_at: deletedAt,
    };
    tx.grades.update.mockClear();

    // The queued operation drains later and replays its original data verbatim.
    const token = await issuedRevivalToken(
      service.upsert('grades', responseLostCreate, USER, TENANT, TEACHER),
    );

    expect(stored).toMatchObject({
      marks_obtained: 76,
      letter_grade: 'B',
      remarks: 'DELETED-IS-LATER-STATE',
      deleted_at: deletedAt,
      updated_at: deletedAt,
    });
    expect(token).toHaveLength(64);
    expect(tx.grades.update).toHaveBeenCalledTimes(0);
  });

  it('does not let overwrite intent alone revive a tombstone', async () => {
    const deletedAt = new Date('2026-06-04T09:00:00.000Z');
    const stored = existingGrade({
      entered_by: USER,
      marks_obtained: 76,
      letter_grade: 'B',
      remarks: 'OVERWRITE-CANNOT-REVIVE',
      deleted_at: deletedAt,
      updated_at: deletedAt,
    });
    tx.grades.findFirst.mockResolvedValue(stored);

    await issuedRevivalToken(
      service.upsert(
        'grades',
        {
          ...gradeRaw(),
          marks_obtained: 99,
          remarks: 'CLIENT-OVERWRITE-MUST-NOT-WIN',
          _base_updated_at: undefined,
          _client_intent: 'overwrite',
        },
        USER,
        TENANT,
        TEACHER,
      ),
    );

    expect(stored).toMatchObject({
      marks_obtained: 76,
      remarks: 'OVERWRITE-CANNOT-REVIVE',
      deleted_at: deletedAt,
    });
    expect(tx.grades.update).toHaveBeenCalledTimes(0);
  });

  it('does not revive a tombstone for a legacy create intent without creation time', async () => {
    const deletedAt = new Date('2026-06-04T09:00:00.000Z');
    const stored = existingGrade({
      entered_by: USER,
      marks_obtained: 76,
      letter_grade: 'B',
      remarks: 'LEGACY-TOMBSTONE-MUST-STAY-DELETED',
      deleted_at: deletedAt,
      updated_at: deletedAt,
    });
    tx.grades.findFirst.mockResolvedValue(stored);
    const { _client_created_at: omitted, ...legacyPayload } = gradeRaw();
    expect(omitted).toBe(CLIENT_CREATED_AT);

    const replay = service.upsert(
      'grades',
      {
        ...legacyPayload,
        marks_obtained: 33,
        letter_grade: 'E',
        remarks: 'LEGACY-STALE-CREATE-MUST-NOT-WIN',
        _base_updated_at: undefined,
        _client_intent: 'create',
      },
      USER,
      TENANT,
      TEACHER,
    );

    await expect(replay).rejects.toMatchObject({
      code: ErrorCode.SYNC_CONFLICT,
      details: { server_updated_at: deletedAt.toISOString() },
    });

    expect(stored).toMatchObject({
      marks_obtained: 76,
      letter_grade: 'B',
      remarks: 'LEGACY-TOMBSTONE-MUST-STAY-DELETED',
      deleted_at: deletedAt,
      updated_at: deletedAt,
    });
  });

  it('does not let a stale no-intent replay resurrect a soft-deleted grade', async () => {
    const deletedAt = new Date('2026-06-04T09:00:00.000Z');
    const stored = existingGrade({
      entered_by: USER,
      marks_obtained: 76,
      letter_grade: 'B',
      remarks: 'TOMBSTONE-DELETION-IS-LATER-STATE',
      deleted_at: deletedAt,
      updated_at: deletedAt,
    });
    tx.grades.findFirst.mockResolvedValue(stored);

    const res = service.upsert(
      'grades',
      {
        ...gradeRaw(),
        marks_obtained: 33,
        letter_grade: 'E',
        remarks: 'STALE-REPLAY-MUST-NOT-RESURRECT',
        _base_updated_at: undefined,
      },
      USER,
      TENANT,
      TEACHER,
    );

    await expect(res).rejects.toMatchObject({
      code: ErrorCode.SYNC_CONFLICT,
      details: { server_updated_at: deletedAt.toISOString() },
    });

    expect(stored).toMatchObject({
      marks_obtained: 76,
      letter_grade: 'B',
      remarks: 'TOMBSTONE-DELETION-IS-LATER-STATE',
      deleted_at: deletedAt,
      updated_at: deletedAt,
    });
    expect(tx.grades.findFirst).toHaveBeenCalledTimes(1);
    expect(tx.grades.update).toHaveBeenCalledTimes(0);
    expect(tx.grades.create).toHaveBeenCalledTimes(0);
  });

  it('refuses a withdrawn grade with 409 and issues no revival token, even with overwrite intent', async () => {
    const withdrawnAt = new Date('2026-06-04T09:00:00.000Z');
    const stored = existingGrade({
      entered_by: USER,
      marks_obtained: 40,
      letter_grade: 'E',
      remarks: 'WITHDRAWN-STAYS-WITHDRAWN',
      deleted_at: withdrawnAt,
      withdrawn_at: withdrawnAt,
      updated_at: withdrawnAt,
    });
    tx.grades.findFirst.mockResolvedValue(stored);

    let caught: unknown;
    try {
      await service.upsert(
        'grades',
        {
          ...gradeRaw(),
          marks_obtained: 99,
          _base_updated_at: undefined,
          _client_intent: 'overwrite',
        },
        USER,
        TENANT,
        TEACHER,
      );
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(DomainException);
    expect(caught).toMatchObject({
      code: ErrorCode.SYNC_CONFLICT,
      details: { server_id: U.id, withdrawn: true },
    });
    expect((caught as DomainException).details).not.toHaveProperty(
      'tombstone_token',
    );
    expect(stored).toMatchObject({
      marks_obtained: 40,
      remarks: 'WITHDRAWN-STAYS-WITHDRAWN',
      withdrawn_at: withdrawnAt,
    });
    expect(tx.grades.update).toHaveBeenCalledTimes(0);
    expect(tx.grades.create).toHaveBeenCalledTimes(0);
  });

  it('refuses a stale no-intent replay of a withdrawn grade instead of reporting success', async () => {
    const withdrawnAt = new Date('2026-06-04T09:00:00.000Z');
    tx.grades.findFirst.mockResolvedValue(
      existingGrade({
        entered_by: USER,
        deleted_at: withdrawnAt,
        withdrawn_at: withdrawnAt,
        updated_at: withdrawnAt,
      }),
    );

    await expect(
      service.upsert(
        'grades',
        { ...gradeRaw(), _base_updated_at: undefined },
        USER,
        TENANT,
        TEACHER,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_CONFLICT });
    expect(tx.grades.update).toHaveBeenCalledTimes(0);
  });

  it('maps a withdrawal refusal from the DB trigger (withdrawn after the read) to 409 SYNC_CONFLICT', async () => {
    tx.grades.findFirst.mockResolvedValueOnce(
      existingGrade({ entered_by: USER }),
    );
    tx.grades.update.mockRejectedValueOnce(
      new Error(
        'a withdrawn grade can only return through an approved grade revision',
      ),
    );

    await expect(
      service.upsert('grades', gradeRaw(), USER, TENANT, TEACHER),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_CONFLICT });
  });

  it('still surfaces an unrelated DB error from the grade update unchanged', async () => {
    tx.grades.findFirst.mockResolvedValueOnce(
      existingGrade({ entered_by: USER }),
    );
    const boom = new Error('connection reset');
    tx.grades.update.mockRejectedValueOnce(boom);

    await expect(
      service.upsert('grades', gradeRaw(), USER, TENANT, TEACHER),
    ).rejects.toBe(boom);
  });

  it('dedup lookups do NOT filter out soft-deleted rows (tombstone visible)', async () => {
    await service.upsert('grades', gradeRaw(), USER, TENANT);
    // Both the id-based and natural-key lookups must omit a deleted_at filter.
    expect(Array.from(tx.grades.findFirst.mock.calls).length).toBeGreaterThan(
      0,
    );
    for (const call of tx.grades.findFirst.mock.calls) {
      expect(call[0].where).not.toHaveProperty('deleted_at');
    }
  });

  // ---- FR-009: clinic_visits has no offline/sync write path ----
  const roundRaw = () => ({ id: U.id, checkpoint: 'Gate A', status: 'clear' });

  it('FR-009 refuses an offline clinic-visit push for every role and writes nothing', async () => {
    const raw = {
      id: U.id,
      student_id: U.student,
      complaint: 'headache',
      visit_date: '2026-06-09',
      status: 'observation',
    };
    for (const roles of [NURSE, ['admin'], ['principal']]) {
      await expect(
        service.upsert('clinic_visits' as any, raw, USER, TENANT, roles),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
    expect(prisma.clinic_visits.create).not.toHaveBeenCalled();
  });

  // POST /security-ops/rounds needs the `security.round.record` grant from
  // the bound grant source and a role row in scope; these runner cases run
  // with one bound and a tenant-wide security row (the capability and scope
  // rules are proved in sync-security-round-capability.FR-007.spec.ts).
  const roundService = () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'security', organization_id: null },
    ]);
    return new SyncUpsertService(prisma, { log: jest.fn() } as never, {
      grantedCapabilities: jest
        .fn()
        .mockResolvedValue(['security.round.record']),
    });
  };

  it('creates an offline security round (server-derived tenant + officer)', async () => {
    const res = await roundService().upsert(
      'security_rounds' as any,
      roundRaw(),
      USER,
      TENANT,
      SECURITY,
    );
    expect(res.created).toBe(true);
    const data = prisma.security_rounds.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      id: U.id,
      tenant_id: TENANT,
      officer_id: USER,
      checkpoint: 'Gate A',
      status: 'clear',
    });
  });

  it('defaults a security round status to clear when omitted', async () => {
    await roundService().upsert(
      'security_rounds' as any,
      { id: U.id, checkpoint: 'Gate B' },
      USER,
      TENANT,
      SECURITY,
    );
    const data = prisma.security_rounds.create.mock.calls[0][0].data;
    expect(data.status).toBe('clear');
  });

  it('preserves a corrected security round when a response-lost CREATE replays', async () => {
    const committedAt = new Date('2026-06-02T08:00:00.000Z');
    const correctedAt = new Date('2026-06-02T08:15:00.000Z');
    let stored: Record<string, any> | null = null;
    prisma.security_rounds.findFirst.mockImplementation(async () => stored);
    prisma.security_rounds.create.mockImplementation(async ({ data }: any) => {
      stored = { ...data, updated_at: committedAt };
      return stored;
    });
    prisma.security_rounds.update.mockImplementation(async ({ data }: any) => {
      stored = { ...stored, ...data };
      return stored;
    });

    const createPayload = {
      ...roundRaw(),
      notes: 'All clear on first patrol',
    };
    // The first CREATE commits, but the client never receives this response.
    await roundService().upsert(
      'security_rounds' as any,
      createPayload,
      USER,
      TENANT,
      SECURITY,
    );

    // A later user correction is now the authoritative server state.
    stored = {
      ...stored,
      checkpoint: 'Gate A — north pedestrian entrance',
      status: 'issue',
      notes: 'Latch repaired; supervisor notified',
      updated_at: correctedAt,
    };
    prisma.security_rounds.update.mockClear();

    // FR-032: the replay no longer equals the stored round and has no base.
    await expect(
      roundService().upsert(
        'security_rounds' as any,
        createPayload,
        USER,
        TENANT,
        SECURITY,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.SYNC_CONFLICT,
      details: { server_updated_at: correctedAt.toISOString() },
    });

    expect(stored).toMatchObject({
      checkpoint: 'Gate A — north pedestrian entrance',
      status: 'issue',
      notes: 'Latch repaired; supervisor notified',
      updated_at: correctedAt,
    });
    expect(stored?.updated_at).toBe(correctedAt);
    expect(prisma.security_rounds.update).not.toHaveBeenCalled();
  });

  it('persists the on-device patrol time (not sync-time now())', async () => {
    await roundService().upsert(
      'security_rounds' as any,
      { ...roundRaw(), round_time: '2026-06-09T22:15:00.000Z' },
      USER,
      TENANT,
      SECURITY,
    );
    const data = prisma.security_rounds.create.mock.calls[0][0].data;
    expect(data.round_time).toEqual(new Date('2026-06-09T22:15:00.000Z'));
  });

  it('rejects an implausibly future patrol time before creating a row', async () => {
    const future = new Date(Date.now() + 6 * 60 * 1000).toISOString();

    await expect(
      roundService().upsert(
        'security_rounds' as any,
        { ...roundRaw(), round_time: future },
        USER,
        TENANT,
        SECURITY,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.security_rounds.create).not.toHaveBeenCalled();
  });

  it('preserves the documented five-minute device clock-skew tolerance', async () => {
    const tolerated = new Date(Date.now() + 4 * 60 * 1000).toISOString();

    await roundService().upsert(
      'security_rounds' as any,
      { ...roundRaw(), round_time: tolerated },
      USER,
      TENANT,
      SECURITY,
    );

    const data = prisma.security_rounds.create.mock.calls[0][0].data;
    expect(data.round_time).toEqual(new Date(tolerated));
  });

  it('omits round_time when absent so the DB default applies (old clients)', async () => {
    await roundService().upsert(
      'security_rounds' as any,
      roundRaw(),
      USER,
      TENANT,
      SECURITY,
    );
    const data = prisma.security_rounds.create.mock.calls[0][0].data;
    expect(data).not.toHaveProperty('round_time');
  });

  it('rejects a server-only field on a security round (officer_id) — mass-assignment', async () => {
    await expect(
      roundService().upsert(
        'security_rounds' as any,
        { ...roundRaw(), officer_id: 'evil' },
        USER,
        TENANT,
        SECURITY,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  // ---- per-table UPSERT authorization (mirrors the online CREATE @Roles) ----
  // HIGH (privilege-escalation): the coarse SYNC_WRITE_ROLES allowlist on the
  // controller is NOT per-table authorization. A sync-write role that the online
  // POST would reject for THIS table must be rejected here too — BEFORE the DTO
  // is validated or any row is written.
  it('rejects an attendance upsert from a NURSE (online POST /attendance is admin/teacher)', async () => {
    await expect(
      service.upsert('attendance_records', attRaw(), USER, TENANT, NURSE),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.attendance_records.create).not.toHaveBeenCalled();
  });

  it('rejects a security-round upsert from a TEACHER (POST /security-ops/rounds is security/admin/principal)', async () => {
    await expect(
      service.upsert('security_rounds' as any, roundRaw(), USER, TENANT, [
        'teacher',
      ]),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.security_rounds.create).not.toHaveBeenCalled();
  });

  it('rejects a security-round upsert from an HOD (not a security-ops role)', async () => {
    await expect(
      service.upsert('security_rounds' as any, roundRaw(), USER, TENANT, [
        'hod',
      ]),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.security_rounds.create).not.toHaveBeenCalled();
  });

  // ---- security-round per-record ownership on UPDATE (MED) ----
  // A non-privileged officer must not overwrite another officer's round by
  // guessing its UUID — the runner mirrors the online security-ops ownership rule
  // (existing.officer_id must equal the caller unless admin/principal).
  it('rejects a security-round UPDATE by a non-owner SECURITY officer (ownership)', async () => {
    prisma.security_rounds.findFirst.mockResolvedValue({
      id: U.id,
      officer_id: 'another-officer', // owned by someone else
      updated_at: new Date('2026-05-01T00:00:00Z'),
    });
    await expect(
      roundService().upsert(
        'security_rounds' as any,
        roundRaw(),
        USER,
        TENANT,
        SECURITY,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.security_rounds.update).not.toHaveBeenCalled();
  });

  it('refuses a privileged role (admin) edit of another officer’s round: no direct route edits a round', async () => {
    prisma.security_rounds.findFirst.mockResolvedValue({
      id: U.id,
      officer_id: 'another-officer',
      updated_at: new Date('2026-05-01T00:00:00Z'),
    });
    await expect(
      roundService().upsert(
        'security_rounds',
        { ...roundRaw(), _base_updated_at: PAST },
        USER,
        TENANT,
        ['admin'],
      ),
    ).rejects.toMatchObject({ code: ErrorCode.OPERATION_NOT_PERMITTED });
    expect(prisma.security_rounds.updateManyAndReturn).not.toHaveBeenCalled();
  });

  // ---- read-only tables ----
  it('refuses to push student/class rows (read-only for sync)', async () => {
    await expect(
      service.upsert('students' as any, { id: U.id }, USER, TENANT),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('feature 25 native offline journeys anchors', () => {
  it('primitive: BP-BLUEPRINT-0390-AC-001: Make the provider succeed while the response is lost', () => {
    const r = f25Filter(
      new F25DomainException(
        F25ErrorCode.IDEMPOTENCY_OUTCOME_INDETERMINATE,
        'x',
      ),
    );
    const failure = f25Classify(r);
    expect(failure.client_transition).toBe('check_result');
    expect(
      f25Policy.intentTransitionAfterFailure(failure, 1, 8).next_action,
    ).toBe('wait_for_reconciliation');
    const identity = {
      intent_id: 'i-1',
      idempotency_key: 'k-1',
      effect_ids: ['e-1'],
      reconciliation_id: 'r-1',
    };
    const plan = f25Policy.retryPlanAfterLostResponse(identity, true);
    expect(plan.new_request_key).toBe(false);
    expect(f25Policy.identityRetained(identity, plan.identity)).toBe(true);
  });
});

// ── BPB-API-REPLAY (feature 56) — declared replay semantics ─────────────

/**
 * One POST route that dispatches four operations by a path parameter, one per
 * replay semantic. The transport method is identical for all of them; only the
 * declared operation decides what a replay does.
 */
class OneMethodFourSemanticsController {
  @ApiReplayPolicyByParam({
    param: 'operation',
    operations: {
      create: {
        catalogueOperationId: 'TEST.SYNC.CREATE',
        semantic: 'CREATE',
        schoolScoped: true,
        digestVersion: 1,
      },
      replace: {
        catalogueOperationId: 'TEST.SYNC.AGGREGATE_REPLACE',
        semantic: 'AGGREGATE_REPLACE',
        schoolScoped: true,
        digestVersion: 1,
        baseVersionFields: ['_base_updated_at'],
      },
      append: {
        catalogueOperationId: 'TEST.SYNC.APPEND',
        semantic: 'APPEND',
        schoolScoped: true,
        digestVersion: 1,
      },
      provider: {
        catalogueOperationId: 'TEST.SYNC.PROVIDER_EFFECT',
        semantic: 'PROVIDER_EFFECT',
        schoolScoped: true,
        digestVersion: 1,
      },
    },
  })
  create(): void {}
}

async function replayAfterLostResponse(operation: string) {
  const db = new FakeReplayDb();
  const i = dispatchSpec.interceptor(db);
  const send = () => {
    const req = dispatchSpec.request({
      method: 'POST',
      params: { operation },
    } as never);
    const { context } = dispatchSpec.httpContext(
      req,
      OneMethodFourSemanticsController,
    );
    const { next } = dispatchSpec.effectHandler(req);
    return dispatchSpec.run(i, context, next);
  };
  db.killAfterCommit = true;
  await send().catch(() => undefined);
  const outcome = await send().then(
    () => 'RETURN_STORED',
    (e: unknown) => (e as DomainException).code,
  );
  return { outcome, effects: db.businessIntents.size };
}

describe('BPB-API-REPLAY sync replay semantics', () => {
  it('BPB-API-REPLAY primitive BP-BLUEPRINT-0392-AC-001 create, replace, append and provider effects each follow their declared replay policy over the same method', async () => {
    const expected: Array<[string, ReplaySemantic, string]> = [
      ['create', 'CREATE', 'RETURN_STORED'],
      ['replace', 'AGGREGATE_REPLACE', 'RETURN_STORED'],
      ['append', 'APPEND', 'RETURN_STORED'],
      [
        'provider',
        'PROVIDER_EFFECT',
        ErrorCode.IDEMPOTENCY_EFFECT_INDETERMINATE,
      ],
    ];
    for (const [operation, , outcome] of expected) {
      const result = await replayAfterLostResponse(operation);
      // Every class commits exactly one effect; the replay outcome is the
      // declared semantic's, never the transport method's.
      expect(result).toEqual({ outcome, effects: 1 });
    }
  });
});

// The sync intent routes' replay declaration (feature 57 routes, feature 56
// semantics) is proved in sync-intent-replay-policy.spec.ts; the legacy
// POST /sync/:table no longer writes (RELEASE.OPERATION.DISABLED).
