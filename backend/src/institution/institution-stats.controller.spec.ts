import { Test, TestingModule } from '@nestjs/testing';
import { InstitutionStatsController } from './institution-stats.controller';
import { InstitutionStatsService } from './services/institution-stats.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { DepartmentsController } from '../departments/departments.controller';
import { DepartmentsService } from '../departments/departments.service';
import {
  DEPARTMENT_CAPABILITY_KEY,
  DepartmentCapabilityGuard,
} from '../departments/department-capability.guard';
import { DepartmentReleaseProfileGuard } from '../departments/department-release-profile.guard';
import { PrismaService } from '../prisma/prisma.service';
import { ROLES_KEY } from '../auth/roles.decorator';
import { assertDepartmentAcceptance } from '../common/graph-department-acceptance-policy-helper';
import {
  DEPARTMENT_CONTROLLER_MANIFEST,
  DEPARTMENT_DECIDED_REGISTER,
  DEPARTMENT_EXEMPLAR_ROW,
  DEPARTMENT_SERVICE_LEGACY_MANIFEST,
  manifestEvidence,
} from '../common/department-acceptance-manifest.fixtures';
import { HttpException } from '@nestjs/common';

describe('InstitutionStatsController', () => {
  let controller: InstitutionStatsController;
  const service = {
    juniorSecondaryStats: jest
      .fn()
      .mockResolvedValue({ activePathways: 0, clubCount: 2 }),
    prePrimaryStats: jest
      .fn()
      .mockResolvedValue({ totalMilestoneRecords: 5, todayReports: 1 }),
    primaryStats: jest
      .fn()
      .mockResolvedValue({ activeHomework: 3, activePrefects: 4 }),
    secondaryStats: jest
      .fn()
      .mockResolvedValue({ pendingApplications: 6, activeCombinations: 7 }),
  };
  const req = { user: { sub: 'user-1' } } as never;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [InstitutionStatsController],
      providers: [{ provide: InstitutionStatsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(InstitutionStatsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('juniorSecondaryStats delegates with caller sub', async () => {
    await controller.juniorSecondaryStats(req);
    expect(service.juniorSecondaryStats).toHaveBeenCalledWith('user-1');
  });

  it('prePrimaryStats delegates with caller sub', async () => {
    await controller.prePrimaryStats(req);
    expect(service.prePrimaryStats).toHaveBeenCalledWith('user-1');
  });

  it('primaryStats delegates with caller sub', async () => {
    await controller.primaryStats(req);
    expect(service.primaryStats).toHaveBeenCalledWith('user-1');
  });

  it('secondaryStats delegates with caller sub', async () => {
    await controller.secondaryStats(req);
    expect(service.secondaryStats).toHaveBeenCalledWith('user-1');
  });

  // ---- feature 61 D4: controller boundary --------------------------------
  it('BP-BLUEPRINT-0766-001 BP-BLUEPRINT-0766-AC-001: Unfinished family moved to a later tranche stays accounted for', async () => {
    // A service-level admission refusal propagates through the controller
    // unchanged; the controller never catches it to return an empty 200.
    service.primaryStats.mockRejectedValueOnce(
      Object.assign(new Error('RELEASE.OPERATION.DISABLED'), {
        status: 404,
        code: 'RELEASE.OPERATION.DISABLED',
      }),
    );
    await expect(controller.primaryStats(req)).rejects.toMatchObject({
      status: 404,
      code: 'RELEASE.OPERATION.DISABLED',
    });
  });

  it('BP-BLUEPRINT-0767-001 BP-BLUEPRINT-0767-AC-001: Census omitting TVET, postgraduate or a country keeps the gate open', async () => {
    // The controller is a thin decorator/DTO boundary; it passes the caller
    // principal to the service and adds no tenant or country input.
    await controller.juniorSecondaryStats(req);
    await controller.prePrimaryStats(req);
    await controller.primaryStats(req);
    await controller.secondaryStats(req);
    for (const method of [
      'juniorSecondaryStats',
      'prePrimaryStats',
      'primaryStats',
      'secondaryStats',
    ] as const) {
      expect(service[method]).toHaveBeenCalledWith('user-1');
      expect(service[method]).not.toHaveBeenCalledWith(
        expect.objectContaining({ profileId: expect.anything() }),
      );
      expect(service[method]).not.toHaveBeenCalledWith(
        expect.objectContaining({ tenantId: expect.anything() }),
      );
    }
  });
});

// BPA-DEPARTMENT-ACCEPTANCE D4: controller-level adverse journeys, judged by
// the acceptance validator together with the D3 service manifest.
describe('department acceptance joined journey', () => {
  const DEPT = '22222222-2222-4222-8222-222222222222';
  // Feature 13 FR-002: the capability guard establishes the leaf scope the
  // grant was issued at; the controller never reads a bare tenant claim.
  const tenantA = {
    departmentScope: { tenantId: 'tenant-a', organizationIds: ['school-a'] },
  } as any;
  const tenantB = {
    departmentScope: { tenantId: 'tenant-b', organizationIds: ['school-b'] },
  } as any;

  type Row = { id: string; tenant_id: string; organization_id: string };

  async function controllerOver(rows: Row[]) {
    const prisma = {
      departments: {
        findFirst: jest.fn(
          async ({
            where,
          }: {
            where: {
              id: string;
              tenant_id: string;
              organization_id: { in: string[] };
            };
          }) =>
            rows.find(
              (r) =>
                r.id === where.id &&
                r.tenant_id === where.tenant_id &&
                where.organization_id.in.includes(r.organization_id),
            ) ?? null,
        ),
      },
    };
    const mod = await Test.createTestingModule({
      controllers: [DepartmentsController],
      providers: [
        DepartmentsService,
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(DepartmentReleaseProfileGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(DepartmentCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    return mod.get<DepartmentsController>(DepartmentsController);
  }

  async function responseOf(run: () => Promise<unknown>) {
    try {
      await run();
    } catch (err) {
      const ex = err as HttpException;
      return { status: ex.getStatus(), body: ex.getResponse() };
    }
    throw new Error('expected the request to be refused');
  }

  it('wrong tenant and unknown id answer the same 404 body', async () => {
    const row = {
      id: DEPT,
      tenant_id: 'tenant-a',
      organization_id: 'school-a',
    };
    const owned = await controllerOver([row]);
    const empty = await controllerOver([]);

    const wrongTenant = await responseOf(() => owned.findOne(DEPT, tenantB));
    const unknownId = await responseOf(() => empty.findOne(DEPT, tenantA));

    expect(wrongTenant.status).toBe(404);
    expect(wrongTenant).toEqual(unknownId);
    // The owner still reads it: the refusal is scope, not a broken route.
    await expect(owned.findOne(DEPT, tenantA)).resolves.toEqual(row);
  });

  it('role-title confusion: a head-of-department title cannot create or delete', () => {
    // Feature 13 FR-002 / US-13.1: authority is the capability granted at the
    // caller leaf; no handler is gated by a role title (HOD or otherwise).
    const capabilityOf = (method: keyof DepartmentsController): string =>
      Reflect.getMetadata(
        DEPARTMENT_CAPABILITY_KEY,
        DepartmentsController.prototype[method],
      );

    for (const method of [
      'create',
      'createBulk',
      'update',
      'remove',
    ] as const) {
      expect(capabilityOf(method)).toBe('department.manage');
      expect(
        Reflect.getMetadata(ROLES_KEY, DepartmentsController.prototype[method]),
      ).toBeUndefined();
    }
    expect(capabilityOf('findAll')).toBe('department.read');
    expect(capabilityOf('findOne')).toBe('department.read');
    expect(
      Reflect.getMetadata(ROLES_KEY, DepartmentsController),
    ).toBeUndefined();
  });

  it('BP-BLUEPRINT-0171-AC-001: For each future department atomic row require explicit', () => {
    const joined = manifestEvidence([
      ...DEPARTMENT_SERVICE_LEGACY_MANIFEST,
      ...DEPARTMENT_CONTROLLER_MANIFEST,
    ]);
    expect(joined.every((e) => e.current_digest === e.reviewed_digest)).toBe(
      true,
    );

    const [verdict] = assertDepartmentAcceptance(
      [DEPARTMENT_EXEMPLAR_ROW],
      joined,
      DEPARTMENT_DECIDED_REGISTER,
    );
    const missing = verdict.reasons
      .filter((r) => r.code === 'MISSING_ADVERSE_CATEGORY')
      .map((r) => r.subject);
    // The controller cases clear role-title confusion...
    expect(missing).not.toContain('role-title confusion');
    expect(missing).not.toContain('wrong tenant');
    // ...but the row is still never EVIDENCED while categories are missing.
    expect(verdict.verdict).toBe('APPLICABILITY_PENDING');
    expect(missing).toContain('sibling school');

    // A manifest of only 403/404 tests is DENIAL_ONLY_EVIDENCE, never EVIDENCED.
    const denialOnly = manifestEvidence(
      [
        ...DEPARTMENT_SERVICE_LEGACY_MANIFEST,
        ...DEPARTMENT_CONTROLLER_MANIFEST,
      ].filter((e) => e.asserted_outcome === 'DENIED'),
    );
    const [denied] = assertDepartmentAcceptance(
      [DEPARTMENT_EXEMPLAR_ROW],
      denialOnly,
      DEPARTMENT_DECIDED_REGISTER,
    );
    expect(denied.verdict).not.toBe('EVIDENCED');
    expect(denied.reasons.map((r) => r.code)).toEqual(
      expect.arrayContaining(['DENIAL_ONLY_EVIDENCE', 'MISSING_SUCCESS_PATH']),
    );
  });
});
