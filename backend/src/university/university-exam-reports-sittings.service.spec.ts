import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';
import { UniversityExamReportsService } from './university-exam-reports.service';
import { UniversityExamReportsSittingsService } from './university-exam-reports-sittings.service';
import { UniversityExamSittingAttendanceService } from './university-exam-sitting-attendance.service';

const SLOT = '00000000-0000-0000-0000-0000000000e1';
const REG = '00000000-0000-0000-0000-0000000000e2';
const INTENT_ATTEND = '00000000-0000-0000-0000-0000000000e3';
const WATERMARK = new Date('2026-11-10T12:00:00Z');

/** FR-020 sitting-attendance and grading-version reports over this feature's own records. */
describe('FR-020 sitting-attendance and grading-version reports', () => {
  const context = universityTestContext('t1', 'u1');
  const tx = {
    security_audit_log: { create: jest.fn() },
    university_exam_report_policies: { findFirst: jest.fn() },
    university_exam_sitting_attendance: {
      groupBy: jest.fn(),
      count: jest.fn(),
      aggregate: jest.fn(),
      create: jest.fn(),
    },
    university_exam_mark_entries: {
      groupBy: jest.fn(),
      count: jest.fn(),
      aggregate: jest.fn(),
    },
    university_exam_result_versions: {
      groupBy: jest.fn(),
      count: jest.fn(),
      aggregate: jest.fn(),
    },
  };
  const prisma = {
    $transaction: jest.fn(),
    security_audit_log: { create: jest.fn() },
    university_exam_timetable: { findFirst: jest.fn() },
    university_exam_seat_reservations: { findFirst: jest.fn() },
    university_exam_sitting_attendance: { findFirst: jest.fn() },
  };
  const asPrisma = () => prisma as unknown as PrismaService;
  const sittings = () => new UniversityExamReportsSittingsService(asPrisma());
  const attendance = () =>
    new UniversityExamSittingAttendanceService(asPrisma());

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation(
      async (fn: (t: unknown) => unknown) => fn(tx),
    );
    tx.university_exam_report_policies.findFirst.mockResolvedValue({
      policy_version: 3,
      min_cohort_size: 5,
    });
  });

  it('FR-020 refuses both reports with POLICY_MISSING when no suppression policy exists', async () => {
    tx.university_exam_report_policies.findFirst.mockResolvedValue(null);
    await expect(sittings().sittingAttendanceReport(context)).rejects.toThrow(
      /POLICY_MISSING/,
    );
    await expect(sittings().gradingVersionReport(context)).rejects.toThrow(
      /POLICY_MISSING/,
    );
    expect(
      tx.university_exam_sitting_attendance.groupBy,
    ).not.toHaveBeenCalled();
    expect(tx.university_exam_mark_entries.groupBy).not.toHaveBeenCalled();
  });

  it('FR-020 sitting attendance suppresses small cells and carries scope, version, denominator and completeness', async () => {
    tx.university_exam_sitting_attendance.groupBy.mockResolvedValue([
      { attendance_status: 'absent', _count: { _all: 2 } },
      { attendance_status: 'present', _count: { _all: 40 } },
    ]);
    tx.university_exam_sitting_attendance.count.mockResolvedValue(42);
    tx.university_exam_sitting_attendance.aggregate.mockResolvedValue({
      _max: { created_at: WATERMARK },
    });
    const report = await sittings().sittingAttendanceReport(context);
    expect(report).toMatchObject({
      report_kind: 'sitting-attendance',
      scope: { tenant_id: 't1', level: 'tenant' },
      denominator: 42,
      completeness: 'complete',
      source_version: {
        watermark: WATERMARK.toISOString(),
        suppression_policy_version: 3,
      },
    });
    expect(report.rows).toEqual([
      { attendance_status: 'absent', count: { value: null, suppressed: true } },
      { attendance_status: 'present', count: { value: 40, suppressed: false } },
    ]);
    expect(tx.university_exam_sitting_attendance.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: 't1' } }),
    );
  });

  it('FR-020 grading versions count mark and result versions, newest watermark, page_only when rows are missing', async () => {
    tx.university_exam_mark_entries.groupBy.mockResolvedValue([
      { mark_version: 1, _count: { _all: 30 } },
    ]);
    tx.university_exam_result_versions.groupBy.mockResolvedValue([
      { result_version: 1, _count: { _all: 3 } },
    ]);
    tx.university_exam_mark_entries.count.mockResolvedValue(30);
    tx.university_exam_result_versions.count.mockResolvedValue(4);
    tx.university_exam_mark_entries.aggregate.mockResolvedValue({
      _max: { created_at: new Date('2026-11-09T00:00:00Z') },
    });
    tx.university_exam_result_versions.aggregate.mockResolvedValue({
      _max: { created_at: WATERMARK },
    });
    const report = await sittings().gradingVersionReport(context);
    expect(report).toMatchObject({
      report_kind: 'grading-version',
      denominator: 34,
      completeness: 'page_only',
      source_version: { watermark: WATERMARK.toISOString() },
    });
    expect(report.rows).toEqual([
      {
        source: 'mark_entry',
        version: 1,
        count: { value: 30, suppressed: false },
      },
      {
        source: 'result_version',
        version: 1,
        count: { value: null, suppressed: true },
      },
    ]);
  });

  it('FR-020 the report route service dispatches the two new kinds to the own-record readers', async () => {
    const reader = sittings();
    const spyA = jest
      .spyOn(reader, 'sittingAttendanceReport')
      .mockResolvedValue({ report_kind: 'sitting-attendance' } as never);
    const spyB = jest
      .spyOn(reader, 'gradingVersionReport')
      .mockResolvedValue({ report_kind: 'grading-version' } as never);
    const service = new UniversityExamReportsService(asPrisma(), reader);
    await service.report(context, 'sitting-attendance');
    await service.report(context, 'grading-version');
    expect(spyA).toHaveBeenCalledWith(context);
    expect(spyB).toHaveBeenCalledWith(context);
  });

  describe('sitting attendance records', () => {
    const dto = {
      registration_id: REG,
      attendance_status: 'present' as const,
      intent_id: INTENT_ATTEND,
    };
    const publishedSlot = { id: SLOT, published_at: new Date() };

    beforeEach(() => {
      prisma.university_exam_timetable.findFirst.mockResolvedValue(
        publishedSlot,
      );
      prisma.university_exam_seat_reservations.findFirst.mockResolvedValue({
        id: 'seat-1',
      });
      tx.university_exam_sitting_attendance.create.mockImplementation(
        async ({ data }: { data: Record<string, unknown> }) => ({
          id: 'att-1',
          ...data,
        }),
      );
    });

    it('FR-020 records attendance for a seated candidate under tenant predicates with an in-transaction audit', async () => {
      const row = await attendance().record(context, SLOT, dto);
      expect(row).toMatchObject({
        tenant_id: 't1',
        timetable_id: SLOT,
        attendance_status: 'present',
      });
      expect(
        prisma.university_exam_seat_reservations.findFirst,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 't1', timetable_id: SLOT, registration_id: REG },
        }),
      );
      expect(tx.security_audit_log.create).toHaveBeenCalledTimes(1);
    });

    it('FR-020 refuses attendance for an unseated candidate, an unpublished slot or an unknown slot', async () => {
      prisma.university_exam_seat_reservations.findFirst.mockResolvedValue(
        null,
      );
      await expect(
        attendance().record(context, SLOT, dto),
      ).rejects.toBeInstanceOf(ConflictException);
      prisma.university_exam_timetable.findFirst.mockResolvedValue({
        id: SLOT,
        published_at: null,
      });
      await expect(
        attendance().record(context, SLOT, dto),
      ).rejects.toBeInstanceOf(ConflictException);
      prisma.university_exam_timetable.findFirst.mockResolvedValue(null);
      await expect(
        attendance().record(context, SLOT, dto),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(
        tx.university_exam_sitting_attendance.create,
      ).not.toHaveBeenCalled();
    });

    it('FR-020 an intent replay returns the first row and a second status for the same candidate conflicts without overwriting', async () => {
      const first = {
        timetable_id: SLOT,
        registration_id: REG,
        attendance_status: 'present',
      };
      prisma.university_exam_sitting_attendance.findFirst.mockResolvedValue(
        first,
      );
      await expect(attendance().record(context, SLOT, dto)).resolves.toBe(
        first,
      );
      await expect(
        attendance().record(context, SLOT, {
          ...dto,
          attendance_status: 'absent',
        }),
      ).rejects.toBeInstanceOf(ConflictException);
      prisma.university_exam_sitting_attendance.findFirst.mockResolvedValue(
        null,
      );
      tx.university_exam_sitting_attendance.create.mockRejectedValue({
        code: 'P2002',
      });
      await expect(
        attendance().record(context, SLOT, {
          ...dto,
          intent_id: '00000000-0000-0000-0000-0000000000e9',
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });
});
