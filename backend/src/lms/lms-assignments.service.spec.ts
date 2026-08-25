import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { LmsAssignmentsService } from './lms-assignments.service';
import { PrismaService } from '../prisma/prisma.service';

const D = new Date('2026-01-01T00:00:00.000Z');

function assignmentRow(over: Record<string, unknown> = {}) {
  return {
    id: 'a1',
    tenant_id: 't1',
    course_id: 'c1',
    course_offering_id: null,
    subject_id: null,
    class_id: null,
    title: 'HW',
    description: 'do it',
    instructions: null,
    max_score: 100,
    due_date: D,
    allow_late_submission: true,
    late_penalty_percent: 10,
    created_by: 'u1',
    is_published: false,
    created_at: D,
    updated_at: D,
    ...over,
  };
}

describe('LmsAssignmentsService', () => {
  let service: LmsAssignmentsService;
  let prisma: any;
  const ADMIN_ROWS = [{ role: 'admin', organization_id: null }];
  const TEACHER_ROWS = [{ role: 'teacher', organization_id: null }];

  beforeEach(async () => {
    prisma = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
      },
      profiles: { findUnique: jest.fn() },
      students: { findFirst: jest.fn() },
      lms_assignments: {
        create: jest.fn(),
        findFirst: jest.fn(),
        updateMany: jest.fn(),
      },
      user_roles: { findMany: jest.fn().mockResolvedValue(ADMIN_ROWS) },
      class_subjects: { findFirst: jest.fn() },
      assignment_submissions: { findFirst: jest.fn() },
      // R67: assertLmsRefsInTenant findFirst-validates each FK in the caller's
      // tenant. Default: every ref resolves (guard passes) so the happy-path
      // create/update tests proceed; foreign-ref cases override with null.
      courses: {
        findFirst: jest.fn(async ({ where }: any) => ({ id: where.id })),
      },
      course_offerings: {
        findFirst: jest.fn().mockResolvedValue({ id: 'co1', course_id: 'c2' }),
      },
      subjects: {
        findFirst: jest.fn().mockResolvedValue({
          id: 's1',
          departments: { organization_id: 'o1' },
        }),
      },
      classes: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'cl1', organization_id: 'o1' }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LmsAssignmentsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(LmsAssignmentsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('create', () => {
    it('returns null when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      expect(
        await service.create('u1', { title: 't', description: 'd' }),
      ).toBeNull();
      expect(prisma.lms_assignments.create).not.toHaveBeenCalled();
    });

    it('creates with tenant + created_by from JWT and maps decimals/dates', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.create.mockResolvedValue(assignmentRow());
      const out = await service.create(
        'u1',
        {
          title: 'HW',
          description: 'do it',
          course_id: 'c1',
          max_score: 100,
          due_date: '2026-01-01T00:00:00.000Z',
          late_penalty_percent: 10,
          allow_late_submission: true,
          is_published: true,
          created_by: 'HACKER',
        },
        ADMIN_ROWS,
      );
      const arg = prisma.lms_assignments.create.mock.calls[0][0].data;
      expect(arg.tenant_id).toBe('t1');
      expect(arg.created_by).toBe('u1');
      expect(String(arg.max_score)).toBe('100');
      expect(arg.due_date).toBeInstanceOf(Date);
      expect(String(arg.late_penalty_percent)).toBe('10');
      expect(out).toMatchObject({
        id: 'a1',
        max_score: 100,
        late_penalty_percent: 10,
      });
    });

    it('interprets an offset-less due time in the tenant timezone', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      prisma.lms_assignments.create.mockResolvedValue(assignmentRow());

      await service.create(
        'u1',
        {
          title: 'HW',
          description: 'do it',
          due_date: '2026-09-01T23:59',
        },
        ADMIN_ROWS,
      );

      expect(
        prisma.lms_assignments.create.mock.calls[0][0].data.due_date,
      ).toEqual(new Date('2026-09-01T20:59:00.000Z'));
    });

    it("R67: rejects a create referencing another tenant's course (FK-tenant guard)", async () => {
      const { ForbiddenException } = require('@nestjs/common');
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.courses.findFirst.mockResolvedValueOnce(null); // foreign course
      await expect(
        service.create('u1', {
          title: 't',
          description: 'd',
          course_id: 'foreign',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.lms_assignments.create).not.toHaveBeenCalled();
    });

    it('leaves optional numeric/date fields null/undefined when omitted', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.create.mockResolvedValue(
        assignmentRow({
          max_score: null,
          due_date: null,
          late_penalty_percent: null,
          allow_late_submission: null,
        }),
      );
      const out = await service.create(
        'u1',
        { title: 't', description: 'd' },
        ADMIN_ROWS,
      );
      const arg = prisma.lms_assignments.create.mock.calls[0][0].data;
      expect(arg.max_score).toBeUndefined();
      expect(arg.due_date).toBeNull();
      expect(arg.late_penalty_percent).toBeNull();
      expect(arg.allow_late_submission).toBe(false);
      expect(out).toMatchObject({
        max_score: 0,
        due_date: null,
        late_penalty_percent: null,
        allow_late_submission: false,
      });
    });
  });

  describe('update', () => {
    it('throws 404 when the assignment is not in the tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst.mockResolvedValue(null);
      await expect(
        service.update('u1', 'a1', { title: 'x' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.lms_assignments.updateMany).not.toHaveBeenCalled();
    });

    it('throws 404 when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(
        service.update('u1', 'a1', { title: 'x' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.lms_assignments.findFirst).not.toHaveBeenCalled();
    });

    it('R67: rejects an update re-pointing at a foreign class (FK-tenant guard)', async () => {
      const { ForbiddenException } = require('@nestjs/common');
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'u1',
        course_id: null,
        course_offering_id: null,
        subject_id: null,
        class_id: null,
      });
      prisma.classes.findFirst.mockResolvedValueOnce(null); // foreign class
      await expect(
        service.update('u1', 'a1', { class_id: 'foreign' }, ADMIN_ROWS),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.lms_assignments.updateMany).not.toHaveBeenCalled();
    });

    it("R14: a plain teacher cannot modify ANOTHER teacher's assignment (object-level authz)", async () => {
      const { ForbiddenException } = require('@nestjs/common');
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        created_by: 'other-teacher',
        course_id: null,
        course_offering_id: null,
        subject_id: null,
        class_id: null,
      });
      await expect(
        service.update('u1', 'a1', { is_published: false }, TEACHER_ROWS),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.lms_assignments.updateMany).not.toHaveBeenCalled();
    });

    it('R14: a privileged role (admin) may modify any assignment', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst
        .mockResolvedValueOnce({
          id: 'a1',
          created_by: 'other-teacher',
          course_id: null,
          course_offering_id: null,
          subject_id: null,
          class_id: null,
        })
        .mockResolvedValueOnce(assignmentRow());
      prisma.lms_assignments.updateMany.mockResolvedValue({ count: 1 });
      await service.update('u1', 'a1', { is_published: false }, ADMIN_ROWS);
      expect(prisma.lms_assignments.updateMany).toHaveBeenCalled();
    });

    it('applies every provided field after asserting ownership', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst
        .mockResolvedValueOnce({
          id: 'a1',
          created_by: 'u1',
          course_id: null,
          course_offering_id: null,
          subject_id: null,
          class_id: null,
        })
        .mockResolvedValueOnce(
          assignmentRow({
            course_id: 'c2',
            course_offering_id: 'co1',
            subject_id: 's1',
            class_id: 'cl1',
          }),
        );
      prisma.lms_assignments.updateMany.mockResolvedValue({ count: 1 });
      await service.update(
        'u1',
        'a1',
        {
          course_id: 'c2',
          course_offering_id: 'co1',
          subject_id: 's1',
          class_id: 'cl1',
          title: 'New',
          description: 'new',
          instructions: 'go',
          max_score: 50,
          due_date: '2026-02-02T00:00:00.000Z',
          allow_late_submission: false,
          late_penalty_percent: 5,
          is_published: true,
        },
        ADMIN_ROWS,
      );
      const data = prisma.lms_assignments.updateMany.mock.calls[0][0].data;
      expect(prisma.lms_assignments.findFirst).toHaveBeenCalledWith({
        where: { id: 'a1', tenant_id: 't1' },
        select: {
          id: true,
          created_by: true,
          course_id: true,
          course_offering_id: true,
          subject_id: true,
          class_id: true,
        },
      });
      expect(data.course_id).toBe('c2');
      expect(data.due_date).toBeInstanceOf(Date);
      expect(String(data.max_score)).toBe('50');
      expect(String(data.late_penalty_percent)).toBe('5');
      expect(data.is_published).toBe(true);
    });

    it('clears due_date when explicitly set to null and skips omitted fields', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.lms_assignments.findFirst
        .mockResolvedValueOnce({
          id: 'a1',
          created_by: 'u1',
          course_id: null,
          course_offering_id: null,
          subject_id: null,
          class_id: null,
        })
        .mockResolvedValueOnce(assignmentRow({ due_date: null }));
      prisma.lms_assignments.updateMany.mockResolvedValue({ count: 1 });
      await service.update('u1', 'a1', { due_date: null as any }, ADMIN_ROWS);
      const data = prisma.lms_assignments.updateMany.mock.calls[0][0].data;
      expect(data.due_date).toBeNull();
      expect(data.title).toBeUndefined();
      expect(data.updated_at).toBeInstanceOf(Date);
    });
  });

  describe('mySubmission', () => {
    it('returns null with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      expect(await service.mySubmission('u1', 'a1')).toBeNull();
    });

    it('returns null when the caller has no student row', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.students.findFirst.mockResolvedValue(null);
      expect(await service.mySubmission('u1', 'a1')).toBeNull();
      expect(prisma.assignment_submissions.findFirst).not.toHaveBeenCalled();
    });

    it('returns null when there is no submission', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.students.findFirst.mockResolvedValue({ id: 'stud1' });
      prisma.assignment_submissions.findFirst.mockResolvedValue(null);
      expect(await service.mySubmission('u1', 'a1')).toBeNull();
    });

    it('maps a found submission (array file_urls, numeric score)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.students.findFirst.mockResolvedValue({ id: 'stud1' });
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        id: 'sub1',
        tenant_id: 't1',
        assignment_id: 'a1',
        student_id: 'stud1',
        submission_text: 'answer',
        file_urls: ['f1', 'f2'],
        submitted_at: D,
        status: 'submitted',
        score: 88,
        feedback: 'good',
        graded_by: 'teacher1',
        graded_at: D,
        created_at: D,
        updated_at: D,
      });
      const out = await service.mySubmission('u1', 'a1');
      expect(prisma.assignment_submissions.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: 't1', assignment_id: 'a1', student_id: 'stud1' },
      });
      expect(out).toMatchObject({
        id: 'sub1',
        file_urls: ['f1', 'f2'],
        score: 88,
        submitted_at: D.toISOString(),
        graded_at: D.toISOString(),
      });
    });

    it('maps null file_urls/score/dates gracefully', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.students.findFirst.mockResolvedValue({ id: 'stud1' });
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        id: 'sub1',
        tenant_id: 't1',
        assignment_id: 'a1',
        student_id: 'stud1',
        submission_text: null,
        file_urls: null,
        submitted_at: null,
        status: 'draft',
        score: null,
        feedback: null,
        graded_by: null,
        graded_at: null,
        created_at: D,
        updated_at: D,
      });
      const out = await service.mySubmission('u1', 'a1');
      expect(out).toMatchObject({
        file_urls: null,
        score: null,
        submitted_at: null,
        graded_at: null,
      });
    });
  });
});
