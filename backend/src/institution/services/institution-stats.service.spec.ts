import { Test, TestingModule } from '@nestjs/testing';
import { InstitutionStatsService } from './institution-stats.service';
import { PrismaService } from '../../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('InstitutionStatsService', () => {
  let service: InstitutionStatsService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    tenants: { findUnique: jest.Mock };
    student_clubs: { count: jest.Mock };
    student_pathway_selections: { count: jest.Mock };
    child_milestone_progress: { count: jest.Mock };
    daily_activity_reports: { count: jest.Mock };
    lms_assignments: { count: jest.Mock };
    prefect_board: { count: jest.Mock };
    university_applications: { count: jest.Mock };
    subject_combinations: { count: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      student_clubs: { count: jest.fn().mockResolvedValue(2) },
      student_pathway_selections: { count: jest.fn().mockResolvedValue(3) },
      child_milestone_progress: { count: jest.fn().mockResolvedValue(5) },
      daily_activity_reports: { count: jest.fn().mockResolvedValue(1) },
      lms_assignments: { count: jest.fn().mockResolvedValue(3) },
      prefect_board: { count: jest.fn().mockResolvedValue(4) },
      university_applications: { count: jest.fn().mockResolvedValue(6) },
      subject_combinations: { count: jest.fn().mockResolvedValue(7) },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InstitutionStatsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(InstitutionStatsService);
  });

  afterEach(() => jest.clearAllMocks());

  // ---- empty-state on no tenant ----------------------------------------
  it('juniorSecondaryStats returns zeros without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.juniorSecondaryStats(U)).toEqual({
      activePathways: 0,
      clubCount: 0,
    });
    expect(prisma.student_clubs.count).not.toHaveBeenCalled();
  });

  it('prePrimaryStats returns zeros without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.prePrimaryStats(U)).toEqual({
      totalMilestoneRecords: 0,
      todayReports: 0,
    });
  });

  it('primaryStats returns zeros without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.primaryStats(U)).toEqual({
      activeHomework: 0,
      activePrefects: 0,
    });
  });

  it('secondaryStats returns zeros without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.secondaryStats(U)).toEqual({
      pendingApplications: 0,
      activeCombinations: 0,
    });
  });

  // ---- happy paths + tenant scoping ------------------------------------
  it('juniorSecondaryStats derives active clubs and approved pathways', async () => {
    const res = await service.juniorSecondaryStats(U);
    expect(res).toEqual({ activePathways: 3, clubCount: 2 });
    expect(prisma.student_pathway_selections.count).toHaveBeenCalledWith({
      where: { tenant_id: T, status: 'approved' },
    });
    expect(prisma.student_clubs.count).toHaveBeenCalledWith({
      where: { tenant_id: T, is_active: true },
    });
  });

  it('prePrimaryStats counts milestones and today reports scoped by tenant', async () => {
    const res = await service.prePrimaryStats(U);
    expect(res).toEqual({ totalMilestoneRecords: 5, todayReports: 1 });
    expect(prisma.child_milestone_progress.count).toHaveBeenCalledWith({
      where: { tenant_id: T },
    });
    const reportArg = prisma.daily_activity_reports.count.mock.calls[0][0];
    expect(reportArg.where.tenant_id).toBe(T);
    const { gte, lt } = reportArg.where.report_date;
    expect(gte).toBeInstanceOf(Date);
    expect(lt).toBeInstanceOf(Date);
    // R18: today's window is the TENANT-LOCAL calendar day — a single day,
    // anchored at a date-only UTC midnight (from resolveTenantLocalDate).
    expect(lt.getTime() - gte.getTime()).toBe(24 * 60 * 60 * 1000);
    expect(gte.toISOString()).toMatch(/T00:00:00\.000Z$/);
    expect(prisma.tenants.findUnique).toHaveBeenCalled();
  });

  it('primaryStats counts open homework and active prefects', async () => {
    const res = await service.primaryStats(U);
    expect(res).toEqual({ activeHomework: 3, activePrefects: 4 });
    const hwArg = prisma.lms_assignments.count.mock.calls[0][0];
    expect(hwArg.where.tenant_id).toBe(T);
    expect(hwArg.where.OR).toEqual([
      { due_date: null },
      { due_date: { gte: expect.any(Date) } },
    ]);
    expect(prisma.prefect_board.count).toHaveBeenCalledWith({
      where: { tenant_id: T, is_active: true },
    });
  });

  it('secondaryStats counts pending applications and active combinations', async () => {
    const res = await service.secondaryStats(U);
    expect(res).toEqual({ pendingApplications: 6, activeCombinations: 7 });
    const appArg = prisma.university_applications.count.mock.calls[0][0];
    expect(appArg.where.tenant_id).toBe(T);
    expect(appArg.where.status.in).toContain('submitted');
    expect(prisma.subject_combinations.count).toHaveBeenCalledWith({
      where: { tenant_id: T, is_active: true },
    });
  });
});
