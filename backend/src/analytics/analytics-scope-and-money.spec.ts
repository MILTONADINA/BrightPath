import { buildEmploymentReport as f49BuildEmploymentReport } from '../alumni-outcomes/alumni-employment-report.helper';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { getScopedDashboardStats } from './analytics-dashboard-stats.helper';
import { gatherInsightsTenantData } from './insights-tenant-data.helper';

function baseAnalyticsPrisma() {
  return {
    profiles: { findUnique: jest.fn() },
    tenants: { findUnique: jest.fn() },
    students: { count: jest.fn() },
    staff: { count: jest.fn() },
    classes: { count: jest.fn() },
    user_invitations_v2: { count: jest.fn() },
    attendance_entries: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn(),
      aggregate: jest.fn(),
    },
    invoices: { count: jest.fn(), aggregate: jest.fn() },
    grades: { count: jest.fn(), aggregate: jest.fn() },
  };
}

describe('analytics reporting scope', () => {
  it('keeps insight money in one row currency and preserves Decimal cents', async () => {
    const prisma = baseAnalyticsPrisma();
    prisma.tenants.findUnique.mockResolvedValue({ currency: 'USD' });
    prisma.students.count.mockResolvedValue(1);
    prisma.attendance_entries.count.mockResolvedValue(0);
    prisma.grades.aggregate.mockResolvedValue({
      _avg: { percentage: null },
      _count: { _all: 0 },
    });
    prisma.grades.count.mockResolvedValue(0);
    prisma.invoices.aggregate.mockResolvedValue({
      _sum: {
        total_amount: new Prisma.Decimal('100.30'),
        amount_paid: new Prisma.Decimal('50.20'),
      },
    });
    prisma.invoices.count.mockResolvedValue(0);

    const result = await gatherInsightsTenantData(
      prisma as unknown as PrismaService,
      'tenant-1',
    );

    expect(prisma.invoices.aggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          currency: { equals: 'USD', mode: 'insensitive' },
        }),
      }),
    );
    expect(prisma.invoices.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          currency: { equals: 'USD', mode: 'insensitive' },
        }),
      }),
    );
    expect(result).toMatchObject({
      currency: 'USD',
      totalInvoiced: '100.30',
      totalCollected: '50.20',
      outstanding: '50.10',
      collectionRate: 50,
    });
  });

  it('filters every school-labelled dashboard figure by authenticated profile scope', async () => {
    const prisma = baseAnalyticsPrisma();
    prisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 'tenant-1',
      organization_id: 'school-a',
      school_id: 'legacy-school',
    });
    prisma.tenants.findUnique.mockResolvedValue({ currency: 'NGN' });
    prisma.students.count.mockResolvedValue(2);
    prisma.staff.count.mockResolvedValue(3);
    prisma.classes.count.mockResolvedValue(4);
    prisma.user_invitations_v2.count.mockResolvedValue(5);
    prisma.attendance_entries.aggregate.mockResolvedValue({
      _count: { id: 4 },
    });
    prisma.attendance_entries.count.mockResolvedValue(3);
    prisma.invoices.aggregate.mockResolvedValue({
      _sum: {
        total_amount: new Prisma.Decimal('0.30'),
        amount_paid: new Prisma.Decimal('0.20'),
      },
    });
    prisma.grades.count.mockResolvedValueOnce(4).mockResolvedValueOnce(3);

    const result = await getScopedDashboardStats(
      prisma as unknown as PrismaService,
      'authenticated-user',
      ['admin'],
    );

    expect(prisma.profiles.findUnique).toHaveBeenCalledWith({
      where: { id: 'authenticated-user' },
      select: { tenant_id: true, organization_id: true, school_id: true },
    });
    for (const call of prisma.students.count.mock.calls) {
      expect(call[0].where).toMatchObject({
        tenant_id: 'tenant-1',
        organization_id: 'school-a',
      });
    }
    expect(prisma.staff.count.mock.calls[0][0].where).toMatchObject({
      organization_id: 'school-a',
    });
    expect(prisma.classes.count.mock.calls[0][0].where).toMatchObject({
      organization_id: 'school-a',
    });
    expect(prisma.user_invitations_v2.count.mock.calls[0][0].where.OR).toEqual([
      { organization_id: 'school-a' },
      { organization_id: null, school_id: 'school-a' },
    ]);
    expect(
      prisma.attendance_entries.aggregate.mock.calls[0][0].where,
    ).toMatchObject({
      attendance_records: { classes: { organization_id: 'school-a' } },
    });
    expect(prisma.invoices.aggregate.mock.calls[0][0].where).toMatchObject({
      tenant_id: 'tenant-1',
      organization_id: 'school-a',
      currency: { equals: 'NGN', mode: 'insensitive' },
    });
    for (const call of prisma.grades.count.mock.calls) {
      expect(call[0].where).toMatchObject({
        students: { organization_id: 'school-a' },
      });
    }
    expect(result).toMatchObject({
      attendanceRate: 75,
      passRate: 75,
      collectionRate: 67,
      revenue: '0.20',
      currency: 'NGN',
    });
  });

  it('preserves aggregate money above the IEEE-754 safe boundary', async () => {
    const prisma = baseAnalyticsPrisma();
    prisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 'tenant-1',
      organization_id: null,
      school_id: null,
    });
    prisma.tenants.findUnique.mockResolvedValue({ currency: 'USD' });
    prisma.students.count.mockResolvedValue(1);
    prisma.staff.count.mockResolvedValue(1);
    prisma.classes.count.mockResolvedValue(1);
    prisma.user_invitations_v2.count.mockResolvedValue(0);
    prisma.attendance_entries.count.mockResolvedValue(0);
    prisma.attendance_entries.aggregate.mockResolvedValue({
      _count: { id: 0 },
    });
    prisma.grades.aggregate.mockResolvedValue({
      _avg: { percentage: null },
      _count: { _all: 0 },
    });
    prisma.grades.count.mockResolvedValue(0);
    prisma.invoices.aggregate.mockResolvedValue({
      _sum: {
        total_amount: new Prisma.Decimal('90071992547409.93'),
        amount_paid: new Prisma.Decimal('0.01'),
      },
    });
    prisma.invoices.count.mockResolvedValue(0);

    const insight = await gatherInsightsTenantData(
      prisma as unknown as PrismaService,
      'tenant-1',
    );
    const dashboard = await getScopedDashboardStats(
      prisma as unknown as PrismaService,
      'authenticated-user',
      ['admin'],
    );

    expect(insight.totalInvoiced).toBe('90071992547409.93');
    expect(insight.outstanding).toBe('90071992547409.92');
    expect(dashboard.revenue).toBe('0.01');
  });

  it('uses the authenticated profile legacy school during contract migration', async () => {
    const prisma = baseAnalyticsPrisma();
    prisma.profiles.findUnique.mockResolvedValue({
      tenant_id: 'tenant-1',
      organization_id: null,
      school_id: 'school-legacy',
    });
    prisma.tenants.findUnique.mockResolvedValue({ currency: 'KES' });
    prisma.students.count.mockResolvedValue(0);
    prisma.staff.count.mockResolvedValue(0);
    prisma.classes.count.mockResolvedValue(0);
    prisma.user_invitations_v2.count.mockResolvedValue(0);
    prisma.attendance_entries.aggregate.mockResolvedValue({
      _count: { id: 0 },
    });
    prisma.attendance_entries.count.mockResolvedValue(0);
    prisma.invoices.aggregate.mockResolvedValue({
      _sum: { total_amount: null, amount_paid: null },
    });
    prisma.grades.count.mockResolvedValue(0);

    await getScopedDashboardStats(
      prisma as unknown as PrismaService,
      'authenticated-user',
      [],
    );

    expect(prisma.students.count.mock.calls[0][0].where).toMatchObject({
      organization_id: 'school-legacy',
    });
  });
});

describe('BPB-ALUMNI-OUTCOMES-INTERNATIONAL journey', () => {
  it('BP-BLUEPRINT-0727-AC-001 an employment report binds cohort period provenance and selection bias limits and never claims complete population coverage', () => {
    const cohort = {
      id: 'c-1',
      purpose: 'REGULATORY' as const,
      period_start: new Date('2025-01-01'),
      period_end: new Date('2025-12-31'),
      provenance_ref: 'registrar-export-v3',
      selection_bias_note:
        'contactable graduates only; abroad graduates under-reached',
      row_count: 60,
      member_digest: 'a'.repeat(64),
    };
    const observation = { employmentGranted: 45, employed: 30, industries: [] };
    const report = f49BuildEmploymentReport(cohort, observation, {});
    expect(report.cohort).toEqual({
      id: 'c-1',
      purpose: 'REGULATORY',
      period_start: cohort.period_start,
      period_end: cohort.period_end,
      provenance_ref: 'registrar-export-v3',
      selection_bias_note: cohort.selection_bias_note,
      member_digest: cohort.member_digest,
    });
    expect(report.coverage).toBe('PARTIAL');
    // A complete-population claim with nonrespondents or absent grants is refused.
    expect(() =>
      f49BuildEmploymentReport(cohort, observation, {
        claimCompletePopulation: true,
      }),
    ).toThrow(
      expect.objectContaining({ code: 'ALUMNI.OUTCOME.DENOMINATOR_REJECTED' }),
    );
    // Only a fully observed cohort may be described as the complete population.
    expect(
      f49BuildEmploymentReport(
        cohort,
        { employmentGranted: 60, employed: 60, industries: [] },
        { claimCompletePopulation: true },
      ).coverage,
    ).toBe('COMPLETE_POPULATION');
  });
});
