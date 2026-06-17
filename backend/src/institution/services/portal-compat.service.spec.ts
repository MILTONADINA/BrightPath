import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PortalCompatService } from './portal-compat.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('PortalCompatService', () => {
  let service: PortalCompatService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    staff: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
    developmental_milestones: { findFirst: jest.fn() },
    daily_activity_reports: { upsert: jest.fn(), updateMany: jest.fn() },
    child_milestone_progress: { upsert: jest.fn() },
    reading_levels: { create: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PortalCompatService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(PortalCompatService);
    // Default: the path student belongs to the caller's tenant.
    mockPrisma.students.findFirst.mockResolvedValue({ id: 's-1' });
    // Default: the body milestone belongs to the caller's tenant.
    mockPrisma.developmental_milestones.findFirst.mockResolvedValue({
      id: 'mil-1',
    });
  });

  afterEach(() => jest.clearAllMocks());

  it('saves a daily report with the caller tenant + path student id', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    mockPrisma.daily_activity_reports.upsert.mockResolvedValue({ id: 'r-1' });

    await service.saveDailyReport('u-1', 's-1', {
      date: '2026-06-10',
      mood: 'happy',
    });

    const arg = mockPrisma.daily_activity_reports.upsert.mock.calls[0][0];
    expect(arg.create.tenant_id).toBe('t-1');
    expect(arg.create.student_id).toBe('s-1');
    expect(arg.create.created_by).toBe('staff-1');
  });

  it('records a reading assessment scoped to the caller tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    mockPrisma.reading_levels.create.mockResolvedValue({ id: 'rl-1' });

    await service.recordReadingAssessment('u-1', 's-1', {
      reading_level: 'fluent',
      fluency_wpm: 90,
      accuracy_percent: 95,
    });

    const arg = mockPrisma.reading_levels.create.mock.calls[0][0];
    expect(arg.data.tenant_id).toBe('t-1');
    expect(arg.data.student_id).toBe('s-1');
    expect(arg.data.fluency_wpm).toBe(90);
  });

  it('rejects a caller without a tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    await expect(
      service.sendDailyReport('u-1', 's-1', '2026-06-10'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('wraps meals_summary and tolerates a missing staff record', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.staff.findFirst.mockResolvedValue(null);
    mockPrisma.daily_activity_reports.upsert.mockResolvedValue({ id: 'r-2' });

    await service.saveDailyReport('u-1', 's-1', {
      date: '2026-06-10',
      mood: 'happy',
      meals_summary: 'ate well',
    });

    const arg = mockPrisma.daily_activity_reports.upsert.mock.calls[0][0];
    expect(arg.create.meals_eaten).toEqual({ summary: 'ate well' });
    expect(arg.create.created_by).toBeNull();
  });

  it('sends a daily report (marks it sent to parent)', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    mockPrisma.daily_activity_reports.updateMany.mockResolvedValue({
      count: 1,
    });

    await service.sendDailyReport('u-1', 's-1', '2026-06-10');

    const arg = mockPrisma.daily_activity_reports.updateMany.mock.calls[0][0];
    expect(arg.where).toEqual({
      tenant_id: 't-1',
      student_id: 's-1',
      report_date: new Date('2026-06-10'),
    });
    expect(arg.data.sent_to_parent).toBe(true);
  });

  it('records milestone progress scoped to the caller tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    mockPrisma.child_milestone_progress.upsert.mockResolvedValue({ id: 'm-1' });

    await service.recordMilestoneProgress('u-1', 's-1', {
      milestoneId: 'mil-1',
      status: 'achieved',
      notes: 'great',
    });

    const arg = mockPrisma.child_milestone_progress.upsert.mock.calls[0][0];
    expect(arg.create.tenant_id).toBe('t-1');
    expect(arg.create.milestone_id).toBe('mil-1');
    expect(arg.create.assessed_by).toBe('staff-1');
  });

  it('nulls reading numerics when fluency/accuracy are omitted', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    mockPrisma.reading_levels.create.mockResolvedValue({ id: 'rl-2' });

    await service.recordReadingAssessment('u-1', 's-1', {
      reading_level: 'emerging',
    });

    const arg = mockPrisma.reading_levels.create.mock.calls[0][0];
    expect(arg.data.fluency_wpm).toBeNull();
    expect(arg.data.accuracy_percent).toBeNull();
  });

  // --- Cross-tenant write guard (R7-08 / R7-09) ---
  // The non-tenant-scoped unique upsert keys ((student_id, report_date) /
  // (student_id, milestone_id)) let a tenant-A caller overwrite tenant-B's row
  // via the update branch unless the path studentId is verified to belong to
  // the caller's tenant first. These assert the student check is scoped by
  // tenant_id AND that NO write happens when the student is foreign.

  it('R7-08: rejects saveDailyReport for a student in another tenant (no upsert)', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    // Student belongs to tenant t-2, so the tenant-scoped lookup misses.
    mockPrisma.students.findFirst.mockResolvedValue(null);

    await expect(
      service.saveDailyReport('u-1', 'foreign-student', {
        date: '2026-06-10',
        mood: 'happy',
      }),
    ).rejects.toThrow(NotFoundException);

    expect(mockPrisma.students.findFirst).toHaveBeenCalledWith({
      where: { id: 'foreign-student', tenant_id: 't-1' },
      select: { id: true },
    });
    expect(mockPrisma.daily_activity_reports.upsert).not.toHaveBeenCalled();
  });

  it('R7-09: rejects recordMilestoneProgress for a student in another tenant (no upsert)', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    mockPrisma.students.findFirst.mockResolvedValue(null);

    await expect(
      service.recordMilestoneProgress('u-1', 'foreign-student', {
        milestoneId: 'mil-1',
        status: 'achieved',
      }),
    ).rejects.toThrow(NotFoundException);

    expect(mockPrisma.students.findFirst).toHaveBeenCalledWith({
      where: { id: 'foreign-student', tenant_id: 't-1' },
      select: { id: true },
    });
    expect(mockPrisma.child_milestone_progress.upsert).not.toHaveBeenCalled();
  });

  it('R7-09b: rejects recordMilestoneProgress for a milestone in another tenant (no upsert)', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    // Student is in-tenant, but the milestone belongs to another tenant.
    mockPrisma.students.findFirst.mockResolvedValue({ id: 's-1' });
    mockPrisma.developmental_milestones.findFirst.mockResolvedValue(null);

    await expect(
      service.recordMilestoneProgress('u-1', 's-1', {
        milestoneId: 'foreign-milestone',
        status: 'achieved',
      }),
    ).rejects.toThrow(NotFoundException);

    expect(mockPrisma.developmental_milestones.findFirst).toHaveBeenCalledWith({
      where: { id: 'foreign-milestone', tenant_id: 't-1' },
      select: { id: true },
    });
    expect(mockPrisma.child_milestone_progress.upsert).not.toHaveBeenCalled();
  });

  it('sibling: rejects recordReadingAssessment for a student in another tenant (no create)', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    mockPrisma.students.findFirst.mockResolvedValue(null);

    await expect(
      service.recordReadingAssessment('u-1', 'foreign-student', {
        reading_level: 'fluent',
      }),
    ).rejects.toThrow(NotFoundException);

    expect(mockPrisma.students.findFirst).toHaveBeenCalledWith({
      where: { id: 'foreign-student', tenant_id: 't-1' },
      select: { id: true },
    });
    expect(mockPrisma.reading_levels.create).not.toHaveBeenCalled();
  });
});
