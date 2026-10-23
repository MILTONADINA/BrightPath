import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { SubjectsEnrollmentsController } from './subjects-enrollments.controller';
import { SubjectsEnrollmentsService } from './subjects-enrollments.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

describe('SubjectsEnrollmentsController', () => {
  let controller: SubjectsEnrollmentsController;

  const mockPrisma = {
    students: { findFirst: jest.fn() },
    user_roles: { findMany: jest.fn() },
    student_course_enrollments: {
      findMany: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
      findFirst: jest.fn(),
      delete: jest.fn(),
      create: jest.fn(),
    },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };
  const mockEnrollments = { enroll: jest.fn() };
  const req = { user: { sub: 'u-1', tenant_id: 't-1' } } as never;
  const scopedEnrollment = (over: Record<string, unknown> = {}) => ({
    id: 'e-1',
    grade: null,
    credits_earned: null,
    students: { organization_id: 'school-a' },
    ...over,
  });

  beforeEach(async () => {
    mockPrisma.students.findFirst.mockResolvedValue({
      id: 's-1',
      organization_id: 'school-a',
    });
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    // R120-24 / INV-CONC-001: withdrawStudent now runs the guard read and the
    // hard delete inside ONE deleteParentWithLockedGuard transaction that holds
    // the row `SELECT ... FOR UPDATE`. By default the tx client IS this mock so
    // the pre-existing per-delegate assertions below still apply verbatim; the
    // race tests further down hand it a DISTINCT tx to prove both statements
    // really travel on the transaction client.
    mockPrisma.$queryRaw.mockResolvedValue([{ id: 'e-1' }]);
    mockPrisma.$transaction.mockImplementation((arg: unknown) =>
      typeof arg === 'function'
        ? (arg as (tx: unknown) => unknown)(mockPrisma)
        : Promise.all(arg as Promise<unknown>[]),
    );
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SubjectsEnrollmentsController],
      providers: [
        { provide: PrismaService, useValue: mockPrisma },
        { provide: SubjectsEnrollmentsService, useValue: mockEnrollments },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(SubjectsEnrollmentsController);
  });

  afterEach(() => jest.clearAllMocks());

  // ---- R5-07: cross-tenant read of any student's enrollments ----
  describe('getStudentEnrollments (R5-07)', () => {
    it('scopes the enrollment read by the caller tenant', async () => {
      mockPrisma.student_course_enrollments.findMany.mockResolvedValue([]);

      await controller.getStudentEnrollments(req, 's-1', {});

      expect(
        mockPrisma.student_course_enrollments.findMany,
      ).toHaveBeenCalledWith({
        where: { student_id: 's-1', tenant_id: 't-1' },
        include: { courses: true },
        orderBy: { id: 'asc' },
        take: 26,
      });
    });

    it('returns a keyset { data, meta } page bounded by limit and after', async () => {
      mockPrisma.student_course_enrollments.count.mockResolvedValue(5);
      mockPrisma.student_course_enrollments.findMany.mockResolvedValue([
        { id: 'c2' },
        { id: 'c3' },
        { id: 'c4' },
      ]);

      const page = await controller.getStudentEnrollments(req, 's-1', {
        limit: 2,
        after: 'c1',
      });

      expect(
        mockPrisma.student_course_enrollments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { student_id: 's-1', tenant_id: 't-1', id: { gt: 'c1' } },
          take: 3,
        }),
      );
      expect(page).toEqual({
        data: [{ id: 'c2' }, { id: 'c3' }],
        meta: { total: 5, limit: 2, hasMore: true, nextCursor: 'c3' },
      });
    });

    it('caps an oversized limit at 100 rows', async () => {
      mockPrisma.student_course_enrollments.findMany.mockResolvedValue([]);
      await controller.getStudentEnrollments(req, 's-1', { limit: 9999 });
      expect(
        mockPrisma.student_course_enrollments.findMany.mock.calls.at(-1)[0]
          .take,
      ).toBe(101);
    });

    it('never queries without a tenant_id filter', async () => {
      mockPrisma.student_course_enrollments.findMany.mockResolvedValue([]);

      await controller.getStudentEnrollments(req, 's-foreign', {});

      const arg =
        mockPrisma.student_course_enrollments.findMany.mock.calls[0][0];
      // The bare { student_id } shape (the vulnerable form) must NOT be used.
      expect(arg.where).toHaveProperty('tenant_id', 't-1');
    });
  });

  // ---- R5-06: cross-tenant hard DELETE of any enrollment by id ----
  describe('withdrawStudent (R5-06)', () => {
    it('hard-deletes only after a tenant-scoped existence check', async () => {
      mockPrisma.student_course_enrollments.findFirst.mockResolvedValue({
        ...scopedEnrollment(),
      });
      mockPrisma.student_course_enrollments.delete.mockResolvedValue({
        id: 'e-1',
      });

      await controller.withdrawStudent(req, 'e-1');

      expect(
        mockPrisma.student_course_enrollments.findFirst,
      ).toHaveBeenCalledWith({
        where: { id: 'e-1', tenant_id: 't-1' },
        // grade/credits_earned are selected too: the delete is refused when
        // either is recorded (see enrollment-delete-guard).
        select: { id: true, grade: true, credits_earned: true },
      });
      expect(mockPrisma.student_course_enrollments.delete).toHaveBeenCalledWith(
        {
          where: {
            id: 'e-1',
            tenant_id: 't-1',
            students: { organization_id: 'school-a' },
          },
        },
      );
    });

    it('REGRESSION: refuses to erase an enrollment carrying a grade', async () => {
      // student_course_enrollments has NO deleted_at, and grade/credits_earned
      // feed cumulative GPA + the transcript. Deleting a graded row rewrites a
      // student's academic standing with no recovery path.
      mockPrisma.student_course_enrollments.findFirst.mockResolvedValue({
        ...scopedEnrollment({ grade: 'B+' }),
      });

      await expect(controller.withdrawStudent(req, 'e-1')).rejects.toThrow(
        /recorded grade B\+/,
      );
      expect(
        mockPrisma.student_course_enrollments.delete,
      ).not.toHaveBeenCalled();
    });

    it('REGRESSION: refuses when only credits were awarded', async () => {
      mockPrisma.student_course_enrollments.findFirst.mockResolvedValue({
        ...scopedEnrollment({ credits_earned: 3.5 }),
      });

      await expect(controller.withdrawStudent(req, 'e-1')).rejects.toThrow(
        /3\.5 credit/,
      );
      expect(
        mockPrisma.student_course_enrollments.delete,
      ).not.toHaveBeenCalled();
    });

    it('points the caller at the withdraw route that keeps history', async () => {
      mockPrisma.student_course_enrollments.findFirst.mockResolvedValue({
        ...scopedEnrollment({ grade: 'A', credits_earned: 4 }),
      });
      await expect(controller.withdrawStudent(req, 'e-1')).rejects.toThrow(
        /withdraw/,
      );
    });

    it('still deletes an ungraded enrollment — the data-entry mistake path', async () => {
      mockPrisma.student_course_enrollments.findFirst.mockResolvedValue({
        ...scopedEnrollment(),
      });
      mockPrisma.student_course_enrollments.delete.mockResolvedValue({
        id: 'e-1',
      });
      await controller.withdrawStudent(req, 'e-1');
      expect(mockPrisma.student_course_enrollments.delete).toHaveBeenCalled();
    });

    it('treats an empty-string grade as ungraded, not as a recorded mark', async () => {
      mockPrisma.student_course_enrollments.findFirst.mockResolvedValue({
        ...scopedEnrollment({ grade: '' }),
      });
      mockPrisma.student_course_enrollments.delete.mockResolvedValue({
        id: 'e-1',
      });
      await controller.withdrawStudent(req, 'e-1');
      expect(mockPrisma.student_course_enrollments.delete).toHaveBeenCalled();
    });

    it('404s and does NOT delete a foreign-tenant enrollment', async () => {
      // Enrollment belongs to another tenant -> tenant-scoped lookup misses.
      mockPrisma.student_course_enrollments.findFirst.mockResolvedValue(null);

      await expect(
        controller.withdrawStudent(req, 'e-foreign'),
      ).rejects.toThrow(NotFoundException);

      expect(
        mockPrisma.student_course_enrollments.delete,
      ).not.toHaveBeenCalled();
    });
  });

  // ---- R120-24 (INV-CONC-001): guard + delete must be one locked tx ----
  describe('withdrawStudent — check-then-delete race (R120-24)', () => {
    // A DISTINCT transaction client: if either statement is issued on the
    // pooled client instead of `tx`, it lands on `mockPrisma` and these
    // assertions fail. That is the whole point — the old code read the guard on
    // `this.prisma` (outside any transaction) and deleted on `this.prisma`, so
    // a `PATCH /grades/enrollments/:id` committing `grade` in the window was
    // hard-deleted with no deleted_at and no audit row.
    const makeTx = () => ({
      student_course_enrollments: {
        findFirst: jest.fn().mockResolvedValue(scopedEnrollment()),
        delete: jest.fn().mockResolvedValue({ id: 'e-1' }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      $queryRaw: mockPrisma.$queryRaw,
    });

    it('REGRESSION: the guard read AND the delete run on the tx client', async () => {
      const tx = makeTx();
      mockPrisma.$transaction.mockImplementationOnce((arg: unknown) =>
        (arg as (t: unknown) => unknown)(tx),
      );

      await controller.withdrawStudent(req, 'e-1');

      expect(tx.student_course_enrollments.findFirst).toHaveBeenCalledWith({
        where: { id: 'e-1', tenant_id: 't-1' },
        select: { id: true, grade: true, credits_earned: true },
      });
      expect(tx.student_course_enrollments.delete).toHaveBeenCalledWith({
        where: {
          id: 'e-1',
          tenant_id: 't-1',
          students: { organization_id: 'school-a' },
        },
      });
      // Neither statement may travel on the pooled (autocommit) client.
      expect(
        mockPrisma.student_course_enrollments.findFirst,
      ).not.toHaveBeenCalled();
      expect(
        mockPrisma.student_course_enrollments.delete,
      ).not.toHaveBeenCalled();
    });

    it('REGRESSION: takes a tenant-scoped FOR UPDATE lock BEFORE the guard reads', async () => {
      const tx = makeTx();
      const order: string[] = [];
      mockPrisma.$queryRaw.mockImplementationOnce(() => {
        order.push('lock');
        return Promise.resolve([{ id: 'e-1' }]);
      });
      tx.student_course_enrollments.findFirst.mockImplementation((args) => {
        order.push(args.select.students ? 'scope' : 'guard');
        return Promise.resolve(scopedEnrollment());
      });
      tx.student_course_enrollments.delete.mockImplementationOnce(() => {
        order.push('delete');
        return Promise.resolve({ id: 'e-1' });
      });
      mockPrisma.$transaction.mockImplementationOnce((arg: unknown) =>
        (arg as (t: unknown) => unknown)(tx),
      );

      await controller.withdrawStudent(req, 'e-1');

      expect(order).toEqual(['lock', 'scope', 'guard', 'delete']);
      const lockSql = JSON.stringify(mockPrisma.$queryRaw.mock.calls[0][0]);
      expect(lockSql).toMatch(/FOR UPDATE/);
      expect(lockSql).toMatch(/student_course_enrollments/);
      expect(lockSql).toMatch(/tenant_id/);
      expect(mockPrisma.$queryRaw.mock.calls[0][0].values).toEqual([
        'e-1',
        't-1',
      ]);
    });

    it('REGRESSION: a grade that lands before the lock is seen and 409s', async () => {
      // Serialised the correct way round: the PATCH commits first, so the
      // guard — now reading inside the lock — sees grade 'A' and refuses.
      const tx = makeTx();
      tx.student_course_enrollments.findFirst.mockResolvedValue({
        ...scopedEnrollment({ grade: 'A', credits_earned: '3.0' }),
      });
      mockPrisma.$transaction.mockImplementationOnce((arg: unknown) =>
        (arg as (t: unknown) => unknown)(tx),
      );

      await expect(controller.withdrawStudent(req, 'e-1')).rejects.toThrow(
        /recorded grade A/,
      );
      expect(tx.student_course_enrollments.delete).not.toHaveBeenCalled();
    });

    it('rejects a school-B enrollment on school-A authority inside the locked tx', async () => {
      const tx = makeTx();
      tx.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: 'school-a' },
      ]);
      tx.student_course_enrollments.findFirst.mockResolvedValue(
        scopedEnrollment({
          students: { organization_id: 'school-b' },
        }),
      );
      mockPrisma.$transaction.mockImplementationOnce((arg: unknown) =>
        (arg as (t: unknown) => unknown)(tx),
      );

      await expect(controller.withdrawStudent(req, 'e-1')).rejects.toThrow(
        /not scoped to the enrollment school/i,
      );
      expect(tx.student_course_enrollments.delete).not.toHaveBeenCalled();
      expect(
        mockPrisma.student_course_enrollments.findFirst,
      ).not.toHaveBeenCalled();
    });

    it('404s from the LOCK when the row is another tenant’s, without reading the guard', async () => {
      const tx = makeTx();
      mockPrisma.$queryRaw.mockResolvedValueOnce([]);
      mockPrisma.$transaction.mockImplementationOnce((arg: unknown) =>
        (arg as (t: unknown) => unknown)(tx),
      );

      await expect(
        controller.withdrawStudent(req, 'e-foreign'),
      ).rejects.toThrow(NotFoundException);
      expect(tx.student_course_enrollments.findFirst).not.toHaveBeenCalled();
      expect(tx.student_course_enrollments.delete).not.toHaveBeenCalled();
    });
  });

  // ---- R16-01: cross-tenant FK-on-create via the body studentId ----
  describe('enrollStudent (R16-01)', () => {
    it('delegates to the service with the caller tenant and body', async () => {
      mockEnrollments.enroll.mockResolvedValue({ id: 'enr-1' });

      const result = await controller.enrollStudent(req, {
        studentId: 's-1',
        courseId: 'c-1',
      } as never);

      expect(result).toEqual({ id: 'enr-1' });
      expect(mockEnrollments.enroll).toHaveBeenCalledWith('t-1', 'u-1', {
        studentId: 's-1',
        courseId: 'c-1',
      });
    });

    it('propagates a service NotFoundException (foreign / deleted student)', async () => {
      mockEnrollments.enroll.mockRejectedValue(
        new NotFoundException('Student not found'),
      );

      await expect(
        controller.enrollStudent(req, {
          studentId: 'foreign-stu',
          courseId: 'c-1',
        } as never),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
