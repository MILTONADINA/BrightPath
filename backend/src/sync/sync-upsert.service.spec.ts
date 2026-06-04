import { BadRequestException } from '@nestjs/common';
import { SyncUpsertService } from './sync-upsert.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

const U = {
  id: 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
  class: 'b1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
  student: 'c1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
  subject: 'd1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
  assessment: 'e1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
  section: 'f1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
  term: '01b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d',
};
const TENANT = 'tenant-1';
const USER = 'user-1';
const PAST = '2026-06-01T00:00:00.000Z';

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
});

describe('SyncUpsertService', () => {
  let prisma: any;
  let tx: any;
  let service: SyncUpsertService;

  beforeEach(() => {
    tx = {
      attendance_records: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest
          .fn()
          .mockResolvedValue({ id: U.id, updated_at: new Date() }),
        update: jest
          .fn()
          .mockResolvedValue({ id: U.id, updated_at: new Date() }),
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
    prisma = {
      classes: { findFirst: jest.fn().mockResolvedValue({ id: U.class }) },
      students: { findFirst: jest.fn().mockResolvedValue({ id: U.student }) },
      assessments: {
        findFirst: jest.fn().mockResolvedValue({ id: U.assessment }),
      },
      subjects: { findFirst: jest.fn().mockResolvedValue({ id: 'subj' }) },
      class_sections: { findFirst: jest.fn().mockResolvedValue({ id: 'cs' }) },
      terms: { findFirst: jest.fn().mockResolvedValue({ id: 'term' }) },
      $transaction: jest.fn((cb: any) => cb(tx)),
    };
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

  // ---- cross-tenant guard ----
  it('blocks an attendance write when the class is not in the tenant', async () => {
    prisma.classes.findFirst.mockResolvedValue(null);
    await expect(
      service.upsert('attendance_records', attRaw(), USER, TENANT),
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
      status: 'draft',
      notes: 'old',
      updated_at: new Date('2026-05-01T00:00:00Z'), // older than base → no conflict
    });
    const res = await service.upsert(
      'attendance_records',
      attRaw(),
      USER,
      TENANT,
    );
    expect(res.created).toBe(false);
    expect(tx.attendance_records.update).toHaveBeenCalled();
  });

  // ---- conflict resolution ----
  it('returns 409 SYNC_CONFLICT when the server record is newer than the client base', async () => {
    tx.attendance_records.findFirst.mockResolvedValueOnce({
      id: U.id,
      status: 'approved',
      notes: 'server',
      tenant_id: TENANT,
      updated_at: new Date('2026-06-03T00:00:00Z'), // newer than _base (2026-06-01)
    });
    await expect(
      service.upsert('attendance_records', attRaw(), USER, TENANT),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_CONFLICT });
    // server record is returned, tenant_id stripped
    try {
      await service.upsert('attendance_records', attRaw(), USER, TENANT);
    } catch (e) {
      expect((e as DomainException).details?.server_record).not.toHaveProperty(
        'tenant_id',
      );
    }
  });

  // ---- grade validation ----
  it('rejects a grade where marks_obtained > max_marks', async () => {
    await expect(
      service.upsert(
        'grades',
        { ...gradeRaw(), marks_obtained: 150 },
        USER,
        TENANT,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.GRADE_OUT_OF_RANGE });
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

  // ---- read-only tables ----
  it('refuses to push student/class rows (read-only for sync)', async () => {
    await expect(
      service.upsert('students' as any, { id: U.id }, USER, TENANT),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
