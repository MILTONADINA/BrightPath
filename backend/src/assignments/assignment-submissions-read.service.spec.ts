import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AssignmentSubmissionsReadService } from './assignment-submissions-read.service';
import { PrismaService } from '../prisma/prisma.service';

type Mock = ReturnType<typeof jest.fn>;

interface PrismaMock {
  profiles: { findUnique: Mock; findMany: Mock };
  students: { findFirst: Mock };
  class_subjects: { findFirst: Mock };
  classes: { findFirst: Mock };
  user_roles: { findMany: Mock };
  submission_files: { findMany: Mock };
  assignment_submissions: { findFirst: Mock; findMany: Mock };
  file_records: { findMany: Mock };
}

function buildPrisma(): PrismaMock {
  return {
    profiles: { findUnique: jest.fn(), findMany: jest.fn() },
    students: { findFirst: jest.fn() },
    class_subjects: { findFirst: jest.fn() },
    classes: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: 'school-1' }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          ['admin', 'teacher', 'class_teacher', 'principal', 'hod'].map(
            (role) => ({ role, organization_id: null }),
          ),
        ),
    },
    submission_files: { findMany: jest.fn() },
    assignment_submissions: { findFirst: jest.fn(), findMany: jest.fn() },
    file_records: { findMany: jest.fn().mockResolvedValue([]) },
  };
}

const LEGACY = 'legacy-preinspection-unscanned';
const signed = (key: string) => `https://signed.example/${key}?token=t`;

const fullRow = () => ({
  id: 'sub1',
  tenant_id: 't1',
  assignment_id: 'a1',
  student_id: 'stu1',
  submission_text: 'answer',
  submission_notes: null,
  file_urls: null,
  submitted_at: new Date('2026-01-01'),
  status: 'graded',
  score: 90,
  letter_grade: 'A',
  feedback: 'good',
  graded_by: 'grader1',
  graded_at: new Date('2026-01-02'),
  created_at: new Date('2026-01-01'),
  updated_at: new Date('2026-01-02'),
  students: {
    id: 'stu1',
    admission_number: 'ADM1',
    profiles: { id: 'p1', full_name: 'Jane', email: 'jane@x.com' },
  },
  lms_assignments: {
    id: 'a1',
    title: 'T',
    description: 'D',
    due_date: new Date('2026-02-01'),
    max_score: 100,
    class_id: 'c1',
    subject_id: 's1',
    is_published: true,
    created_by: 'grader1',
  },
});

describe('AssignmentSubmissionsReadService', () => {
  let prisma: PrismaMock;
  let service: AssignmentSubmissionsReadService;
  let files: { getSignedDownloadUrl: Mock };

  beforeEach(() => {
    prisma = buildPrisma();
    files = {
      getSignedDownloadUrl: jest.fn(async (key: string) => signed(key)),
    };
    service = new AssignmentSubmissionsReadService(
      prisma as unknown as PrismaService,
      files as never,
    );
  });

  const withTenant = (t: string | null) =>
    prisma.profiles.findUnique.mockResolvedValue(t ? { tenant_id: t } : null);

  describe('getOne', () => {
    it('maps a full submission for a staff caller (no student_id filter)', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockResolvedValue(null); // staff caller
      prisma.assignment_submissions.findFirst.mockResolvedValue(fullRow());
      prisma.submission_files.findMany.mockResolvedValue([
        {
          id: 'sf-1',
          submission_id: 'sub1',
          file_name: 'essay.pdf',
          file_path: 't1/submissions/sub1/uuid-essay.pdf',
          mime_type: 'application/pdf',
          file_size: 10,
        },
      ]);
      prisma.profiles.findMany.mockResolvedValue([
        { id: 'grader1', full_name: 'Bob' },
      ]);

      const result = await service.getOne('u1', 'sub1', ['admin']);

      const where =
        prisma.assignment_submissions.findFirst.mock.calls[0][0].where;
      expect(where).toEqual({ id: 'sub1', tenant_id: 't1' });
      expect(result.score).toBe(90);
      expect(result.assignment?.max_score).toBe(100);
      expect(result.student?.profile).toEqual({
        id: 'p1',
        full_name: 'Jane',
        email: 'jane@x.com',
      });
      expect(result.graded_by_profile).toEqual({
        id: 'grader1',
        full_name: 'Bob',
      });
      // A pre-lifecycle object of the retired writer's exact shape is served
      // as legacy through a fresh capability — never its stored path.
      expect(result.files).toEqual([
        {
          id: 'sf-1',
          fileId: null,
          name: 'essay.pdf',
          url: signed('t1/submissions/sub1/uuid-essay.pdf'),
          type: 'application/pdf',
          size: 10,
          ingestState: LEGACY,
        },
      ]);
    });

    it('INV-STORAGE-006: mints only for a usable record bound to this submission and never returns a path', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockResolvedValue(null);
      prisma.assignment_submissions.findFirst.mockResolvedValue(fullRow());
      const bound = 't1/assignment/2026/bound.pdf';
      const foreign = 't1/assignment/2026/foreign.pdf';
      const pending = 't1/assignment/2026/pending.pdf';
      const strayLegacy = 't1/submissions/OTHER/uuid-x.pdf';
      prisma.submission_files.findMany.mockResolvedValue(
        [bound, foreign, pending, strayLegacy].map((file_path, i) => ({
          id: `sf-${i}`,
          submission_id: 'sub1',
          file_name: `f${i}.pdf`,
          file_path,
          mime_type: 'application/pdf',
          file_size: 1,
        })),
      );
      const record = (path: string, over: Record<string, unknown>) => ({
        id: `rec-${path}`,
        path,
        file_name: 'n.pdf',
        category: 'assignment',
        ingest_state: 'usable',
        entity_type: 'assignment_submission',
        entity_id: 'sub1',
        uploaded_by: 'u-student',
        deleted_at: null,
        ...over,
      });
      prisma.file_records.findMany.mockResolvedValue([
        record(bound, {}),
        record(foreign, { entity_id: 'sub-OTHER' }),
        record(pending, { ingest_state: 'quarantined' }),
      ]);
      prisma.profiles.findMany.mockResolvedValue([]);

      const result = await service.getOne('u1', 'sub1', ['admin']);

      expect(result.files.map((f) => [f.ingestState, f.url])).toEqual([
        ['usable', signed(bound)],
        ['unavailable', null],
        ['quarantined', null],
        ['unavailable', null],
      ]);
      expect(prisma.file_records.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 't1',
            path: { in: [bound, foreign, pending, strayLegacy] },
          },
        }),
      );
      expect(files.getSignedDownloadUrl).toHaveBeenCalledTimes(1);
      for (const path of [bound, foreign, pending, strayLegacy]) {
        expect(JSON.stringify(result.files)).not.toContain(`"${path}"`);
      }
    });

    it('throws NotFound when the caller has no tenant', async () => {
      withTenant(null);
      await expect(service.getOne('u1', 'sub1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.assignment_submissions.findFirst).not.toHaveBeenCalled();
    });

    it('restricts a student caller to their own submission and 404s a miss', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockResolvedValue({ id: 'stuMe' });
      prisma.assignment_submissions.findFirst.mockResolvedValue(null);

      await expect(service.getOne('u1', 'sub1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      const where =
        prisma.assignment_submissions.findFirst.mock.calls[0][0].where;
      expect(where).toEqual({
        id: 'sub1',
        tenant_id: 't1',
        student_id: 'stuMe',
      });
    });

    it('maps null relations gracefully (no assignment/student/grader/score)', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockResolvedValue({ id: 'stu1' });
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        ...fullRow(),
        score: null,
        graded_by: null,
        letter_grade: null,
        students: null,
        lms_assignments: null,
      });
      prisma.submission_files.findMany.mockResolvedValue([]);

      const result = await service.getOne('u1', 'sub1');

      expect(result.score).toBeNull();
      expect(result.assignment).toBeNull();
      expect(result.student).toBeNull();
      expect(result.graded_by_profile).toBeNull();
      expect(result.files).toEqual([]);
      // graded_by null -> no grader lookup query
      expect(prisma.profiles.findMany).not.toHaveBeenCalled();
    });

    it('returns null graded_by_profile when the grader profile is absent', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockResolvedValue(null);
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        ...fullRow(),
        graded_by: 'ghost',
      });
      prisma.submission_files.findMany.mockResolvedValue([]);
      prisma.profiles.findMany.mockResolvedValue([]); // grader not found

      const result = await service.getOne('u1', 'sub1', ['admin']);
      expect(prisma.profiles.findMany).toHaveBeenCalled();
      expect(result.graded_by_profile).toBeNull();
    });

    it('INV-TRUTH-004 follows every file cursor before grouping attachments', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockResolvedValue(null);
      prisma.assignment_submissions.findFirst.mockResolvedValue(fullRow());
      const firstPage = Array.from({ length: 1000 }, (_, index) => ({
        id: `file-${index}`,
        submission_id: 'sub1',
        file_name: `file-${index}.pdf`,
        file_path: `/t1/file-${index}.pdf`,
        mime_type: 'application/pdf',
        file_size: index,
      }));
      const lateFile = {
        id: 'file-late',
        submission_id: 'sub1',
        file_name: 'late.pdf',
        file_path: 't1/submissions/sub1/uuid-late.pdf',
        mime_type: 'application/pdf',
        file_size: 42,
      };
      prisma.submission_files.findMany.mockImplementation(({ cursor }) =>
        Promise.resolve(cursor ? [lateFile] : firstPage),
      );
      prisma.profiles.findMany.mockResolvedValue([
        { id: 'grader1', full_name: 'Grader' },
      ]);

      const result = await service.getOne('admin-user', 'sub1', ['admin']);

      expect(result.files).toHaveLength(1001);
      expect(result.files.at(-1)).toEqual({
        id: 'file-late',
        fileId: null,
        name: 'late.pdf',
        url: signed('t1/submissions/sub1/uuid-late.pdf'),
        type: 'application/pdf',
        size: 42,
        ingestState: LEGACY,
      });
      expect(prisma.submission_files.findMany).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          cursor: { id: 'file-999' },
          skip: 1,
          take: 1000,
        }),
      );
    });

    it('404s a staff read whose parent assignment is unavailable', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockResolvedValue(null);
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        ...fullRow(),
        lms_assignments: null,
      });

      await expect(
        service.getOne('admin-user', 'sub1', ['admin']),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.submission_files.findMany).not.toHaveBeenCalled();
    });

    it('blocks a plain teacher from reading a submission outside classes they teach', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockResolvedValue(null);
      prisma.assignment_submissions.findFirst.mockResolvedValue({
        ...fullRow(),
        lms_assignments: {
          ...fullRow().lms_assignments,
          created_by: 'another-teacher',
        },
      });
      prisma.class_subjects.findFirst.mockResolvedValue(null);
      prisma.submission_files.findMany.mockResolvedValue([]);
      prisma.profiles.findMany.mockResolvedValue([]);

      await expect(
        service.getOne('plain-teacher', 'sub1', ['teacher']),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.submission_files.findMany).not.toHaveBeenCalled();
      expect(prisma.profiles.findMany).not.toHaveBeenCalled();
    });
  });

  describe('getForStudent', () => {
    it('returns [] when the caller has no tenant', async () => {
      withTenant(null);
      expect(await service.getForStudent('u1', 'stu1')).toEqual([]);
      expect(prisma.assignment_submissions.findMany).not.toHaveBeenCalled();
    });

    it('returns [] when a student caller requests a peer id', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockResolvedValue({ id: 'other' });
      expect(await service.getForStudent('u1', 'stu1')).toEqual([]);
      expect(prisma.assignment_submissions.findMany).not.toHaveBeenCalled();
    });

    it('returns [] when a staff caller finds no rows', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockResolvedValue(null);
      prisma.assignment_submissions.findMany.mockResolvedValue([]);
      expect(await service.getForStudent('u1', 'stu1')).toEqual([]);
      expect(prisma.submission_files.findMany).not.toHaveBeenCalled();
    });

    it('maps rows for the owning student incl. null profile/max_score/file meta', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockResolvedValue({ id: 'stu1' });
      prisma.assignment_submissions.findMany.mockResolvedValue([
        {
          ...fullRow(),
          id: 'sub2',
          score: 80,
          graded_by: 'g1',
          students: { id: 'stu1', admission_number: 'A', profiles: null },
          lms_assignments: { ...fullRow().lms_assignments, max_score: null },
        },
      ]);
      prisma.submission_files.findMany.mockResolvedValue([
        {
          id: 'sf-2',
          submission_id: 'sub2',
          file_name: 'f2',
          file_path: '/p2',
          mime_type: null,
          file_size: null,
        },
      ]);
      prisma.profiles.findMany.mockResolvedValue([
        { id: 'g1', full_name: null },
      ]);

      const [row] = await service.getForStudent('u1', 'stu1');

      const where = prisma.assignment_submissions.findMany.mock.calls[0][0];
      expect(where.where).toEqual({ tenant_id: 't1', student_id: 'stu1' });
      expect(where.take).toBe(1000);
      expect(row.score).toBe(80);
      expect(row.student?.profile).toBeNull();
      expect(row.assignment?.max_score).toBeNull();
      expect(row.graded_by_profile).toEqual({ id: 'g1', full_name: '' });
      // A stored locator that is neither a canonical record nor the legacy
      // writer's shape is never echoed back and never minted.
      expect(row.files).toEqual([
        {
          id: 'sf-2',
          fileId: null,
          name: 'f2',
          url: null,
          type: '',
          size: 0,
          ingestState: 'unavailable',
        },
      ]);
    });

    it("filters submissions outside the plain teacher's classes and subjects", async () => {
      withTenant('t1');
      prisma.students.findFirst.mockResolvedValue(null);
      prisma.assignment_submissions.findMany.mockResolvedValue([
        {
          ...fullRow(),
          lms_assignments: {
            ...fullRow().lms_assignments,
            created_by: 'another-teacher',
          },
        },
      ]);
      prisma.class_subjects.findFirst.mockResolvedValue(null);
      prisma.submission_files.findMany.mockResolvedValue([]);
      prisma.profiles.findMany.mockResolvedValue([]);

      await expect(
        service.getForStudent('plain-teacher', 'stu1', ['teacher']),
      ).resolves.toEqual([]);
      expect(prisma.submission_files.findMany).not.toHaveBeenCalled();
      expect(prisma.profiles.findMany).not.toHaveBeenCalled();
    });

    it('propagates authorization lookup failures instead of hiding them as denials', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockResolvedValue(null);
      prisma.assignment_submissions.findMany.mockResolvedValue([
        {
          ...fullRow(),
          lms_assignments: {
            ...fullRow().lms_assignments,
            created_by: 'another-teacher',
          },
        },
      ]);
      prisma.class_subjects.findFirst.mockRejectedValue(
        new Error('authorization lookup failed'),
      );

      await expect(
        service.getForStudent('plain-teacher', 'stu1', ['teacher']),
      ).rejects.toThrow('authorization lookup failed');
      expect(prisma.submission_files.findMany).not.toHaveBeenCalled();
    });

    it('returns owned rows and reuses authorization for the same assignment scope', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockResolvedValue(null);
      const owned = {
        ...fullRow(),
        lms_assignments: {
          ...fullRow().lms_assignments,
          created_by: 'plain-teacher',
        },
      };
      prisma.assignment_submissions.findMany.mockResolvedValue([
        owned,
        { ...owned, id: 'sub2' },
        { ...owned, id: 'orphan', lms_assignments: null },
      ]);
      prisma.submission_files.findMany.mockResolvedValue([]);
      prisma.profiles.findMany.mockResolvedValue([
        { id: 'grader1', full_name: 'Grader' },
      ]);

      const rows = await service.getForStudent('plain-teacher', 'stu1', [
        'teacher',
      ]);

      expect(rows.map((row) => row.id)).toEqual(['sub1', 'sub2']);
      expect(prisma.class_subjects.findFirst).not.toHaveBeenCalled();
      expect(prisma.submission_files.findMany).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          submission_id: { in: ['sub1', 'sub2'] },
        },
        orderBy: { id: 'asc' },
        take: 1000,
      });
    });

    it('INV-TRUTH-004 exhausts submissions before applying staff authorization', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockResolvedValue(null);
      const hidden = Array.from({ length: 1000 }, (_, index) => ({
        ...fullRow(),
        id: `hidden-${index}`,
        lms_assignments: {
          ...fullRow().lms_assignments,
          created_by: 'another-teacher',
        },
      }));
      const lateOwned = {
        ...fullRow(),
        id: 'late-owned',
        lms_assignments: {
          ...fullRow().lms_assignments,
          created_by: 'plain-teacher',
        },
      };
      prisma.assignment_submissions.findMany.mockImplementation(({ cursor }) =>
        Promise.resolve(cursor ? [lateOwned] : hidden),
      );
      prisma.class_subjects.findFirst.mockResolvedValue(null);
      prisma.submission_files.findMany.mockResolvedValue([]);
      prisma.profiles.findMany.mockResolvedValue([
        { id: 'grader1', full_name: 'Grader' },
      ]);

      const result = await service.getForStudent('plain-teacher', 'stu1', [
        'teacher',
      ]);

      expect(result.map((row) => row.id)).toEqual(['late-owned']);
      expect(prisma.assignment_submissions.findMany).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          cursor: { id: 'hidden-999' },
          skip: 1,
          take: 1000,
        }),
      );
    });

    it('INV-TRUTH-004 and INV-TENANCY-001 resolve every in-tenant grader', async () => {
      withTenant('t1');
      prisma.students.findFirst.mockResolvedValue({ id: 'stu1' });
      const submissions = Array.from({ length: 1001 }, (_, index) => ({
        ...fullRow(),
        id: `submission-${index}`,
        graded_by: `grader-${index}`,
      }));
      prisma.assignment_submissions.findMany.mockImplementation(({ cursor }) =>
        Promise.resolve(
          cursor ? submissions.slice(1000) : submissions.slice(0, 1000),
        ),
      );
      prisma.submission_files.findMany.mockResolvedValue([]);
      const profiles = submissions.map((_, index) => ({
        id: `grader-${index}`,
        full_name: `Grader ${index}`,
      }));
      prisma.profiles.findMany.mockImplementation(({ take }) =>
        Promise.resolve(take ? profiles.slice(0, take) : profiles),
      );

      const result = await service.getForStudent('student-user', 'stu1');

      expect(result).toHaveLength(1001);
      expect(result.at(-1)?.graded_by_profile).toEqual({
        id: 'grader-1000',
        full_name: 'Grader 1000',
      });
      expect(prisma.profiles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: { in: expect.arrayContaining(['grader-1000']) },
            tenant_id: 't1',
          },
        }),
      );
      expect(prisma.profiles.findMany.mock.calls[0][0]).not.toHaveProperty(
        'take',
      );
    });
  });
});
