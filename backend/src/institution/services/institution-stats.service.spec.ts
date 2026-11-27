import { Test, TestingModule } from '@nestjs/testing';
import { InstitutionStatsService } from './institution-stats.service';
import { PrismaService } from '../../prisma/prisma.service';
import { assertDepartmentAcceptance } from '../../common/graph-department-acceptance-policy-helper';
import {
  DEPARTMENT_DECIDED_REGISTER,
  DEPARTMENT_EXEMPLAR_REGISTER,
  DEPARTMENT_EXEMPLAR_ROW,
  DEPARTMENT_SERVICE_LEGACY_MANIFEST,
  manifestEvidence,
} from '../../common/department-acceptance-manifest.fixtures';
import {
  ACTIVE_RELEASE_PROFILE,
  ActiveReleaseProfile,
  UNSIGNED_EMPTY_RELEASE_PROFILE,
} from '../../common/active-release-profile';
import { DomainException } from '../../common/errors/domain.exception';

/** Test fixture: a signed profile admitting every school level (feature 61). */
const ALL_LEVELS_PROFILE: ActiveReleaseProfile = {
  profileId: 'TEST_ALL_LEVELS_FIXTURE',
  signed: true,
  rows: [],
  admittedLevels: ['PRE_PRIMARY', 'PRIMARY', 'JUNIOR_SECONDARY', 'SECONDARY'],
};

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
    user_roles: { findMany: jest.Mock };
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
      // SEC-F8-SIB: default caller is tenant-wide staff (no school on the row).
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InstitutionStatsService,
        { provide: PrismaService, useValue: prisma },
        { provide: ACTIVE_RELEASE_PROFILE, useValue: ALL_LEVELS_PROFILE },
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

  // ---- feature 61 D3: profile admission at the service boundary ----------
  it('BP-BLUEPRINT-0766-001 BP-BLUEPRINT-0766-AC-001: Unfinished family moved to a later tranche stays accounted for', async () => {
    // The unsigned profile admits no level, so every institution level refuses
    // before any tenant/domain read (no reachable success path).
    const denied = await Test.createTestingModule({
      providers: [
        InstitutionStatsService,
        { provide: PrismaService, useValue: prisma },
        {
          provide: ACTIVE_RELEASE_PROFILE,
          useValue: UNSIGNED_EMPTY_RELEASE_PROFILE,
        },
      ],
    }).compile();
    const noAdmitService = denied.get(InstitutionStatsService);
    for (const method of [
      'juniorSecondaryStats',
      'prePrimaryStats',
      'primaryStats',
      'secondaryStats',
    ] as const) {
      await expect(noAdmitService[method](U)).rejects.toBeInstanceOf(
        DomainException,
      );
      await expect(noAdmitService[method](U)).rejects.toMatchObject({
        code: 'RELEASE.OPERATION.DISABLED',
        status: 404,
      });
    }
  });

  it('BP-BLUEPRINT-0767-001 BP-BLUEPRINT-0767-AC-001: Census omitting TVET, postgraduate or a country keeps the gate open', async () => {
    // The signed all-levels fixture is the "green pilot" for school levels;
    // it must still predicate tenant_id on every Prisma count.
    await service.juniorSecondaryStats(U);
    await service.prePrimaryStats(U);
    await service.primaryStats(U);
    await service.secondaryStats(U);
    for (const model of [
      prisma.student_pathway_selections,
      prisma.student_clubs,
      prisma.child_milestone_progress,
      prisma.daily_activity_reports,
      prisma.lms_assignments,
      prisma.prefect_board,
      prisma.university_applications,
      prisma.subject_combinations,
    ]) {
      expect(model.count).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: T }),
        }),
      );
    }
  });
});

// BPA-DEPARTMENT-ACCEPTANCE D3: the departments module as one exemplar
// DepartmentAtomicRow, judged by the acceptance validator (INV-VERIFY-091).
describe('department acceptance server primitives', () => {
  it('BP-BLUEPRINT-0171-AC-001: For each future department atomic row require explicit', () => {
    const evidence = manifestEvidence(DEPARTMENT_SERVICE_LEGACY_MANIFEST);
    // Every legacy title still exists in this file (otherwise it is stale).
    expect(evidence.every((e) => e.current_digest === e.reviewed_digest)).toBe(
      true,
    );

    // Against the committed register cells (001..012 PENDING) the row is
    // pending for each undecided global criterion.
    const [registered] = assertDepartmentAcceptance(
      [DEPARTMENT_EXEMPLAR_ROW],
      evidence,
      DEPARTMENT_EXEMPLAR_REGISTER,
    );
    expect(registered.verdict).toBe('APPLICABILITY_PENDING');
    expect(
      registered.reasons.filter((r) => r.code === 'MISSING_APPLICABILITY'),
    ).toHaveLength(12);

    // With the legacy tests only, the verdict names the missing service-level
    // adverse categories; a valid success path is proven, so it is not a
    // denial-only rejection.
    const [legacy] = assertDepartmentAcceptance(
      [DEPARTMENT_EXEMPLAR_ROW],
      evidence,
      DEPARTMENT_DECIDED_REGISTER,
    );
    expect(legacy.verdict).toBe('APPLICABILITY_PENDING');
    const missing = legacy.reasons
      .filter((r) => r.code === 'MISSING_ADVERSE_CATEGORY')
      .map((r) => r.subject);
    expect(missing).toEqual(
      expect.arrayContaining([
        'sibling school',
        'stale or revoked authority',
        'duplicate or concurrent transition',
      ]),
    );
    expect(missing).not.toContain('wrong tenant');
    expect(missing).not.toContain('retention or deletion');
    expect(legacy.reasons.map((r) => r.code)).not.toContain(
      'DENIAL_ONLY_EVIDENCE',
    );
    expect(legacy.reasons.map((r) => r.code)).not.toContain(
      'MISSING_SUCCESS_PATH',
    );
  });

  it('removing one mapped legacy test from the manifest re-opens exactly its category', () => {
    const baseline = assertDepartmentAcceptance(
      [DEPARTMENT_EXEMPLAR_ROW],
      manifestEvidence(DEPARTMENT_SERVICE_LEGACY_MANIFEST),
      DEPARTMENT_DECIDED_REGISTER,
    )[0].reasons;
    const [reopened] = assertDepartmentAcceptance(
      [DEPARTMENT_EXEMPLAR_ROW],
      manifestEvidence(
        DEPARTMENT_SERVICE_LEGACY_MANIFEST.filter(
          (e) => e.category !== 'retention_or_deletion',
        ),
      ),
      DEPARTMENT_DECIDED_REGISTER,
    );
    const added = reopened.reasons.filter(
      (r) =>
        !baseline.some((b) => b.code === r.code && b.subject === r.subject),
    );
    expect(added).toEqual([
      { code: 'MISSING_ADVERSE_CATEGORY', subject: 'retention or deletion' },
    ]);
  });

  it('a renamed legacy test is stale evidence, not proof', () => {
    const renamed = DEPARTMENT_SERVICE_LEGACY_MANIFEST.map((e) =>
      e.category === 'wrong_tenant'
        ? { ...e, title: `${e.title} (renamed away)` }
        : e,
    );
    const [verdict] = assertDepartmentAcceptance(
      [DEPARTMENT_EXEMPLAR_ROW],
      manifestEvidence(renamed),
      DEPARTMENT_DECIDED_REGISTER,
    );
    expect(verdict.reasons).toContainEqual({
      code: 'MISSING_ADVERSE_CATEGORY',
      subject: 'wrong tenant',
    });
    expect(verdict.reasons.map((r) => r.code)).toContain('STALE_EVIDENCE');
  });

  it('legacy tests authored by the implementation author are not independent', () => {
    const [verdict] = assertDepartmentAcceptance(
      [DEPARTMENT_EXEMPLAR_ROW],
      manifestEvidence(
        DEPARTMENT_SERVICE_LEGACY_MANIFEST,
        DEPARTMENT_EXEMPLAR_ROW.implementation_authors[0],
      ),
      DEPARTMENT_DECIDED_REGISTER,
    );
    expect(verdict.reasons.map((r) => r.code)).toEqual(
      expect.arrayContaining(['MISSING_SUCCESS_PATH', 'NOT_INDEPENDENT']),
    );
  });
});
