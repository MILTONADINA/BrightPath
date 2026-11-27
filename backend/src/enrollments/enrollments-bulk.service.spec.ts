import { Test, TestingModule } from '@nestjs/testing';
import { AuditService } from '../audit/audit.service';
import { BadRequestException } from '@nestjs/common';
import { EnrollmentsBulkService } from './enrollments-bulk.service';
import { PrismaService } from '../prisma/prisma.service';

// MEDIUM fix: bulk enrolment previously bypassed the class_sections.capacity
// ceiling the single-create (insertEnrollmentWithCapacity) and transfer
// siblings enforce — a capped section could be overfilled in one batch. Both
// bulk paths now recount active enrolments per target section inside a
// Serializable transaction and reject any batch that would exceed capacity.
describe('EnrollmentsBulkService', () => {
  let service: EnrollmentsBulkService;
  let prisma: any;
  let tx: any;

  const echoIds = () =>
    jest.fn().mockImplementation(({ where }: any) => {
      const ids = where.id?.in ?? [];
      return Promise.resolve(ids.map((id: string) => ({ id })));
    });

  beforeEach(async () => {
    tx = {
      student_enrollments: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      class_sections: {
        findMany: jest.fn().mockResolvedValue([{ id: 'sec-1', capacity: 40 }]),
      },
    };
    prisma = {
      // assertBulkEnrollmentTargetsInTenant: every referenced id is in-tenant
      students: { findMany: echoIds() },
      class_sections: { findMany: echoIds() },
      grade_levels: { findMany: echoIds() },
      academic_years: { findMany: echoIds() },
      // resolveBulkEnrollDate → resolveTenantTimezone
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      $transaction: jest.fn().mockImplementation(async (cb: any) => cb(tx)),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EnrollmentsBulkService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: { logAwait: jest.fn() } },
      ],
    }).compile();
    service = module.get(EnrollmentsBulkService);
  });

  const row = (student: string) => ({
    student_id: student,
    class_section_id: 'sec-1',
    grade_level_id: 'gl-1',
    academic_year_id: 'ay-1',
    tenant_id: 't-1',
  });

  describe('bulkEnroll — capacity ceiling', () => {
    it('locks live students and the active target inside the insert transaction', async () => {
      tx.$queryRaw = jest
        .fn()
        .mockResolvedValueOnce([{ id: 's1' }])
        .mockResolvedValueOnce([{ id: 'sec-1' }]);
      tx.students = { findMany: echoIds() };
      tx.grade_levels = { findMany: echoIds() };
      tx.academic_years = { findMany: echoIds() };

      await service.bulkEnroll([row('s1')]);

      const sql = tx.$queryRaw.mock.calls.map((call: any[]) =>
        call[0].strings.join(' '),
      );
      expect(sql).toHaveLength(2);
      expect(sql[0]).toContain('FROM public.students');
      expect(sql[1]).toContain('is_active = true');
      expect(
        sql.every((statement: string) => statement.includes('FOR UPDATE')),
      ).toBe(true);
    });

    it('REJECTS a batch that would overfill a section (39 active + 2 > 40)', async () => {
      tx.class_sections.findMany.mockResolvedValue([
        { id: 'sec-1', capacity: 40 },
      ]);
      tx.student_enrollments.count.mockResolvedValue(39);

      await expect(service.bulkEnroll([row('s1'), row('s2')])).rejects.toThrow(
        BadRequestException,
      );
      expect(tx.student_enrollments.createMany).not.toHaveBeenCalled();
    });

    it('counts only ACTIVE (non-deleted, enrolled-status) rows, tenant-scoped', async () => {
      tx.student_enrollments.count.mockResolvedValue(39);
      await expect(service.bulkEnroll([row('s1'), row('s2')])).rejects.toThrow(
        BadRequestException,
      );
      expect(tx.student_enrollments.count).toHaveBeenCalledWith({
        where: {
          deleted_at: null,
          class_section_id: 'sec-1',
          status: { in: ['active', 'enrolled'] },
          tenant_id: 't-1',
        },
      });
    });

    it('ALLOWS a batch that fits (38 active + 2 <= 40) and inserts it', async () => {
      tx.student_enrollments.count.mockResolvedValue(38);
      tx.student_enrollments.createMany.mockResolvedValue({ count: 2 });

      await expect(service.bulkEnroll([row('s1'), row('s2')])).resolves.toEqual(
        { count: 2, skipped: 0 },
      );
      expect(tx.student_enrollments.createMany).toHaveBeenCalledWith(
        expect.objectContaining({ skipDuplicates: true }),
      );
    });

    it('treats a null capacity as unlimited (no recount, insert proceeds)', async () => {
      tx.class_sections.findMany.mockResolvedValue([
        { id: 'sec-1', capacity: null },
      ]);
      await expect(service.bulkEnroll([row('s1')])).resolves.toEqual({
        count: 1,
        skipped: 0,
      });
      expect(tx.student_enrollments.count).not.toHaveBeenCalled();
    });

    it('runs the recount-then-insert in a Serializable transaction (TOCTOU)', async () => {
      await service.bulkEnroll([row('s1')]);
      expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: 'Serializable',
      });
    });

    it('rejects a section paired with another in-tenant academic year', async () => {
      prisma.class_sections.findMany.mockResolvedValue([
        {
          id: 'sec-1',
          grade_level_id: 'gl-1',
          academic_year_id: 'year-on-section',
        },
      ]);

      await expect(service.bulkEnroll([row('s1')])).rejects.toThrow(
        'Class section does not belong to the supplied academic year',
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('excludes already-enrolled students from the capacity additions', async () => {
      // s1 already enrolled this year → skipped; only s2 counts as an addition.
      tx.student_enrollments.findMany.mockResolvedValueOnce([
        { student_id: 's1', academic_year_id: 'ay-1' },
      ]);
      tx.class_sections.findMany.mockResolvedValue([
        { id: 'sec-1', capacity: 40 },
      ]);
      tx.student_enrollments.count.mockResolvedValue(39); // 39 + 1 = 40 fits

      await expect(service.bulkEnroll([row('s1'), row('s2')])).resolves.toEqual(
        { count: 1, skipped: 1 },
      );
    });

    it('counts a repeated natural-key row once before the capacity gate', async () => {
      // One seat remains. createMany(skipDuplicates) would insert one row, so
      // counting the repeated request twice must not reject the whole batch.
      tx.student_enrollments.count.mockResolvedValue(39);

      await expect(service.bulkEnroll([row('s1'), row('s1')])).resolves.toEqual(
        { count: 1, skipped: 1 },
      );
      const data = tx.student_enrollments.createMany.mock.calls[0][0].data;
      expect(data).toHaveLength(1);
    });

    it('INV-TRUTH-004 reads past duplicate natural-key candidates', async () => {
      const candidates = [
        { student_id: 's1', academic_year_id: 'ay-1' },
        { student_id: 's1', academic_year_id: 'ay-1' },
        { student_id: 's2', academic_year_id: 'ay-1' },
      ];
      tx.student_enrollments.findMany.mockImplementation(
        ({ take }: { take?: number }) => {
          const limited = take ? candidates.slice(0, take) : candidates;
          return Promise.resolve(
            limited.filter(
              (row, index) =>
                limited.findIndex(
                  (candidate) =>
                    candidate.student_id === row.student_id &&
                    candidate.academic_year_id === row.academic_year_id,
                ) === index,
            ),
          );
        },
      );

      await expect(service.bulkEnroll([row('s1'), row('s2')])).resolves.toEqual(
        { count: 0, skipped: 2 },
      );
      expect(tx.student_enrollments.createMany).not.toHaveBeenCalled();
      expect(
        tx.student_enrollments.findMany.mock.calls[0][0],
      ).not.toHaveProperty('take');
    });
  });

  describe('bulkEnrollStudents — capacity ceiling', () => {
    it('REJECTS when the target section cannot take the whole cohort', async () => {
      tx.class_sections.findMany.mockResolvedValue([
        { id: 'sec-1', capacity: 40 },
      ]);
      tx.student_enrollments.count.mockResolvedValue(39);

      await expect(
        service.bulkEnrollStudents(
          ['s1', 's2'],
          'sec-1',
          'gl-1',
          'ay-1',
          't-1',
        ),
      ).rejects.toThrow(BadRequestException);
      expect(tx.student_enrollments.createMany).not.toHaveBeenCalled();
    });

    it('ALLOWS and inserts when the cohort fits', async () => {
      tx.student_enrollments.count.mockResolvedValue(10);
      tx.student_enrollments.findMany
        .mockResolvedValueOnce([]) // alreadyEnrolled
        .mockResolvedValueOnce([
          { id: 'en-1', student_id: 's1' },
          { id: 'en-2', student_id: 's2' },
        ]); // created

      const result = await service.bulkEnrollStudents(
        ['s1', 's2'],
        'sec-1',
        'gl-1',
        'ay-1',
        't-1',
      );
      expect(result).toEqual({
        enrolled: [{ id: 'en-1' }, { id: 'en-2' }],
        failed: [],
      });
      expect(tx.student_enrollments.createMany).toHaveBeenCalledWith(
        expect.objectContaining({ skipDuplicates: true }),
      );
      expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: 'Serializable',
      });
    });

    it('counts a repeated student id once before the capacity gate', async () => {
      tx.student_enrollments.count.mockResolvedValue(39);
      tx.student_enrollments.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ id: 'en-1', student_id: 's1' }]);

      await expect(
        service.bulkEnrollStudents(
          ['s1', 's1'],
          'sec-1',
          'gl-1',
          'ay-1',
          't-1',
        ),
      ).resolves.toEqual({ enrolled: [{ id: 'en-1' }], failed: [] });
      const data = tx.student_enrollments.createMany.mock.calls[0][0].data;
      expect(data).toHaveLength(1);
    });

    it('INV-TRUTH-004 reads past duplicate already-enrolled candidates', async () => {
      const candidates = [
        { student_id: 's1' },
        { student_id: 's1' },
        { student_id: 's2' },
      ];
      tx.student_enrollments.findMany.mockImplementation(
        ({ select, take }: { select: { id?: boolean }; take?: number }) => {
          if (select.id) {
            return Promise.resolve([
              { id: 'en-1', student_id: 's1' },
              { id: 'en-2', student_id: 's2' },
            ]);
          }
          const limited = take ? candidates.slice(0, take) : candidates;
          return Promise.resolve(
            limited.filter(
              (row, index) =>
                limited.findIndex(
                  (candidate) => candidate.student_id === row.student_id,
                ) === index,
            ),
          );
        },
      );

      await expect(
        service.bulkEnrollStudents(
          ['s1', 's2'],
          'sec-1',
          'gl-1',
          'ay-1',
          't-1',
        ),
      ).resolves.toEqual({
        enrolled: [{ id: 'en-1' }, { id: 'en-2' }],
        failed: [],
      });
      expect(tx.student_enrollments.createMany).not.toHaveBeenCalled();
      expect(
        tx.student_enrollments.findMany.mock.calls[0][0],
      ).not.toHaveProperty('take');
    });
  });
});
