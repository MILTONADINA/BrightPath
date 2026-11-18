import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { PrismaService } from '../prisma/prisma.service';
import { UniversityExamReportsService } from './university-exam-reports.service';
import { UniversityExamReportsSittingsService } from './university-exam-reports-sittings.service';
import { UniversityExamReportPolicyService } from './university-exam-report-policy.service';
import {
  ExamReportPageQueryDto,
  RecordReportPolicyDto,
} from './dto/university-exam-report.dto';
import { universityTestContext } from './university-test-context.spec-helper';

const POLICY_INTENT = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const WATERMARK = new Date('2026-11-10T12:00:00Z');

describe('FR-020 exam reports and suppression', () => {
  let reports: UniversityExamReportsService;
  let policies: UniversityExamReportPolicyService;
  let prisma: any;
  let tx: any;
  const context = universityTestContext('t1', 'u1');

  beforeEach(async () => {
    tx = {
      university_exam_report_policies: {
        findFirst: jest.fn(),
        create: jest.fn(),
      },
      university_exam_registrations: {
        groupBy: jest.fn(),
        count: jest.fn(),
        aggregate: jest.fn(),
      },
      university_exam_timetable: { findMany: jest.fn(), count: jest.fn() },
      university_exam_venues: { findMany: jest.fn() },
      university_exam_seat_reservations: {
        groupBy: jest.fn(),
        aggregate: jest.fn(),
      },
    };
    prisma = {
      university_exam_report_policies: {
        findFirst: jest.fn(),
        create: jest.fn(),
      },
      $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityExamReportsService,
        UniversityExamReportsSittingsService,
        UniversityExamReportPolicyService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    reports = module.get(UniversityExamReportsService);
    policies = module.get(UniversityExamReportPolicyService);
  });

  afterEach(() => jest.clearAllMocks());

  it('FR-020 refuses any report with no configured suppression policy', async () => {
    tx.university_exam_report_policies.findFirst.mockResolvedValue(null);
    await expect(reports.registrationReport(context)).rejects.toThrow(
      /POLICY_MISSING/,
    );
    expect(tx.university_exam_registrations.groupBy).not.toHaveBeenCalled();
  });

  it('FR-020 refuses a cohort threshold below 2 by validation', async () => {
    const dto = plainToInstance(RecordReportPolicyDto, {
      expected_version: 0,
      min_cohort_size: 1,
      intent_id: POLICY_INTENT,
    });
    expect((await validate(dto)).length).toBeGreaterThan(0);
  });

  it('FR-020 records suppression policy version 1 and refuses a stale version', async () => {
    prisma.university_exam_report_policies.findFirst.mockResolvedValue(null);
    tx.university_exam_report_policies.findFirst.mockResolvedValue(null);
    tx.university_exam_report_policies.create.mockResolvedValue({
      policy_version: 1,
    });
    await policies.recordPolicy(
      context,
      plainToInstance(RecordReportPolicyDto, {
        expected_version: 0,
        min_cohort_size: 5,
        intent_id: POLICY_INTENT,
      }),
    );
    expect(tx.university_exam_report_policies.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 't1',
        policy_version: 1,
        min_cohort_size: 5,
        recorded_by: 'u1',
      }),
    });

    jest.clearAllMocks();
    prisma.university_exam_report_policies.findFirst.mockResolvedValue(null);
    tx.university_exam_report_policies.findFirst.mockResolvedValue({
      policy_version: 4,
    });
    await expect(
      policies.recordPolicy(
        context,
        plainToInstance(RecordReportPolicyDto, {
          expected_version: 0,
          min_cohort_size: 7,
          intent_id: POLICY_INTENT,
        }),
      ),
    ).rejects.toThrow(ConflictException);
    expect(tx.university_exam_report_policies.create).not.toHaveBeenCalled();
  });

  it('FR-020 registration report suppresses small cells and binds the snapshot, denominator and watermark', async () => {
    tx.university_exam_report_policies.findFirst.mockResolvedValue({
      policy_version: 2,
      min_cohort_size: 5,
    });
    tx.university_exam_registrations.groupBy.mockResolvedValue([
      { status: 'approved', _count: { _all: 12 } },
      { status: 'denied', _count: { _all: 3 } },
    ]);
    tx.university_exam_registrations.count.mockResolvedValue(15);
    tx.university_exam_registrations.aggregate.mockResolvedValue({
      _max: { created_at: WATERMARK },
    });

    const report = await reports.registrationReport(context);

    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'RepeatableRead',
    });
    expect(report).toEqual({
      report_kind: 'registration',
      scope: { tenant_id: 't1', level: 'tenant' },
      source_version: {
        watermark: WATERMARK.toISOString(),
        suppression_policy_version: 2,
      },
      denominator: 15,
      completeness: 'complete',
      suppression: { min_cohort_size: 5 },
      rows: [
        { status: 'approved', count: { value: 12, suppressed: false } },
        { status: 'denied', count: { value: null, suppressed: true } },
      ],
    });
  });

  it('FR-020 a concurrent correction that leaves rows outside the grouped page is not reported complete', async () => {
    tx.university_exam_report_policies.findFirst.mockResolvedValue({
      policy_version: 2,
      min_cohort_size: 2,
    });
    tx.university_exam_registrations.groupBy.mockResolvedValue([
      { status: 'approved', _count: { _all: 10 } },
    ]);
    tx.university_exam_registrations.count.mockResolvedValue(14);
    tx.university_exam_registrations.aggregate.mockResolvedValue({
      _max: { created_at: WATERMARK },
    });

    const report = await reports.registrationReport(context);

    expect(report.denominator).toBe(14);
    expect(report.completeness).toBe('page_only');
  });

  it('FR-020 a school-scoped caller is refused a tenant-wide report (wrong-school request)', async () => {
    const schoolScoped = universityTestContext('t1', 'u1', 'dean', 'org-1');
    await expect(reports.registrationReport(schoolScoped)).rejects.toThrow(
      ForbiddenException,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-020 venue utilisation reports exact capacity, suppressed seats and page_only beyond the page', async () => {
    tx.university_exam_report_policies.findFirst.mockResolvedValue({
      policy_version: 1,
      min_cohort_size: 3,
    });
    tx.university_exam_timetable.findMany.mockResolvedValue([
      { id: 'slot-a', exam_venue_id: 'venue-1' },
      { id: 'slot-b', exam_venue_id: null },
    ]);
    tx.university_exam_timetable.count.mockResolvedValue(3);
    tx.university_exam_venues.findMany.mockResolvedValue([
      { id: 'venue-1', capacity: 40 },
    ]);
    tx.university_exam_seat_reservations.groupBy.mockResolvedValue([
      { timetable_id: 'slot-a', _count: { _all: 25 } },
    ]);
    tx.university_exam_seat_reservations.aggregate.mockResolvedValue({
      _max: { created_at: WATERMARK },
    });

    const report = await reports.venueUtilisationReport(context, 500);

    expect(tx.university_exam_timetable.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 100 }),
    );
    expect(report.denominator).toBe(3);
    expect(report.completeness).toBe('page_only');
    expect(report.rows).toEqual([
      {
        slot_id: 'slot-a',
        venue_id: 'venue-1',
        capacity: 40,
        seats_reserved: { value: 25, suppressed: false },
      },
      {
        slot_id: 'slot-b',
        venue_id: null,
        capacity: null,
        seats_reserved: { value: null, suppressed: true },
      },
    ]);
  });

  it('FR-020 venue report query accepts at most 100 rows per page', async () => {
    const dto = plainToInstance(ExamReportPageQueryDto, { limit: 101 });
    expect((await validate(dto)).length).toBeGreaterThan(0);
  });
});
