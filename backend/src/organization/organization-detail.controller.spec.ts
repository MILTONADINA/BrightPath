import { NotFoundException as F62NotFound } from '@nestjs/common';
import { plainToInstance as f62PlainToInstance } from 'class-transformer';
import { validate as f62Validate } from 'class-validator';
import {
  INSTITUTION_AUTHORITY_OPERATIONS as F62OPS,
  overrideInstitutionAuthorityForTest as f62OverrideAuthority,
} from '../common/capabilities/institution-model-authority.capabilities';
import { PrismaService as F62PrismaService } from '../prisma/prisma.service';
import { InstitutionModelOptionalLeafPageQueryDto as F62LeafPageQueryDto } from './dto/organization-authority.dto';
import { OrganizationNetworkReportsController as F62NetworkReportsController } from './organization-network-reports.controller';
import { OrganizationNetworkReportsService as F62NetworkReportsService } from './organization-network-reports.service';
import * as F62A from './organization-authority.spec-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { OrganizationDetailController } from './organization-detail.controller';
import { OrganizationDetailService } from './organization-detail.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { AuthUser } from '../auth/authenticated-request.interface';

describe('OrganizationDetailController', () => {
  let controller: OrganizationDetailController;

  const mockService = {
    getDetailedConfig: jest.fn(),
    getTranslations: jest.fn(),
    getSchoolParents: jest.fn(),
  };

  const user: AuthUser = { sub: 'user-1', tenant_id: 'tenant-1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrganizationDetailController],
      providers: [
        { provide: OrganizationDetailService, useValue: mockService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<OrganizationDetailController>(
      OrganizationDetailController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ── authz: getSchoolParents must be staff-only (HIGH PII exposure fix) ──
  describe('@Roles metadata', () => {
    it('getSchoolParents is role-gated to ADMIN/PRINCIPAL/TEACHER/HOD (no @SkipRoles)', () => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        OrganizationDetailController.prototype.getSchoolParents,
      );
      expect(roles).toEqual([
        UserRole.ADMIN,
        UserRole.PRINCIPAL,
        UserRole.TEACHER,
        UserRole.HOD,
      ]);
    });

    it('getSchoolParents no longer carries @SkipRoles (any-tenant-user bypass removed)', () => {
      const skip = Reflect.getMetadata(
        SKIP_ROLES_KEY,
        OrganizationDetailController.prototype.getSchoolParents,
      );
      expect(skip).toBeUndefined();
    });

    it('getSchoolParents must NOT include STUDENT or PARENT', () => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        OrganizationDetailController.prototype.getSchoolParents,
      );
      expect(roles).not.toContain(UserRole.STUDENT);
      expect(roles).not.toContain(UserRole.PARENT);
    });
  });

  describe('getDetailedConfig', () => {
    it('delegates to the service with sub and jwt tenant', () => {
      const cfg = { id: 'tenant-1', tenant_id: 'tenant-1' };
      mockService.getDetailedConfig.mockReturnValue(cfg);

      const result = controller.getDetailedConfig(user);

      expect(mockService.getDetailedConfig).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
      );
      expect(result).toBe(cfg);
    });
  });

  describe('getTranslations', () => {
    it('delegates with the language query', () => {
      mockService.getTranslations.mockReturnValue([]);

      const result = controller.getTranslations(user, 'sw');

      expect(mockService.getTranslations).toHaveBeenCalledWith(
        'user-1',
        'sw',
        'tenant-1',
      );
      expect(result).toEqual([]);
    });

    it('delegates with undefined language when omitted', () => {
      mockService.getTranslations.mockReturnValue([]);

      controller.getTranslations(user);

      expect(mockService.getTranslations).toHaveBeenCalledWith(
        'user-1',
        undefined,
        'tenant-1',
      );
    });
  });

  describe('getSchoolParents', () => {
    it('delegates with sub, schoolId and jwt tenant', () => {
      const rows = [{ id: 'g1' }];
      mockService.getSchoolParents.mockReturnValue(rows);

      const req = {
        organizationScope: { tenantWide: false, organizationIds: ['org-1'] },
      } as never;
      const result = controller.getSchoolParents(user, 'school-1', req);

      expect(mockService.getSchoolParents).toHaveBeenCalledWith(
        'user-1',
        'school-1',
        'tenant-1',
        req.organizationScope,
      );
      expect(result).toBe(rows);
    });
  });
});

// ── Feature 62 D4 anchor (features/feature-62-institution-model.md) ──────────
// Through the routes: GET /organization/schools/:schoolId/parents refuses a
// caller whose only role row names the group root, and GET
// /organization/network/reports gives that caller no operational row. The
// page query DTO caps limit at 100 and requires a UUID leaf. Written, not run.
it('BP-BLUEPRINT-0501-001 BP-BLUEPRINT-0501-AC-001: A group-root admin without a leaf grant sees only authorized scopes', async () => {
  const ADMIN = '8d000000-0000-4000-8000-000000000001';
  const SCHOOL_ID = '8d000000-0000-4000-8000-0000000000aa';
  const prisma = {
    profiles: { findUnique: jest.fn() },
    schools: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: F62A.LEAF_A }),
    },
    guardians: { findMany: jest.fn().mockResolvedValue([]) },
  };
  const detail = new OrganizationDetailController(
    new OrganizationDetailService(prisma as unknown as F62PrismaService),
  );
  const user: AuthUser = { sub: ADMIN, tenant_id: F62A.TENANT };
  const scoped = (organizationIds: string[]) =>
    ({ organizationScope: { tenantWide: false, organizationIds } }) as never;

  await expect(
    detail.getSchoolParents(user, SCHOOL_ID, scoped([F62A.GROUP_ROOT])),
  ).rejects.toBeInstanceOf(F62NotFound);
  expect(prisma.guardians.findMany).not.toHaveBeenCalled();
  await expect(
    detail.getSchoolParents(user, SCHOOL_ID, scoped([F62A.LEAF_A])),
  ).resolves.toEqual([]);

  const restore = f62OverrideAuthority({
    [F62OPS.NETWORK_REPORT_READ]: ['org_admin'],
  });
  try {
    const authority = F62A.createAuthorityPrisma();
    F62A.grantRole(authority, ADMIN, F62A.GROUP_ROOT, 'org_admin');
    F62A.grantRole(authority, ADMIN, null, 'org_admin');
    const reports = new F62NetworkReportsController(
      new F62NetworkReportsService(authority),
    );
    const req = { user: { sub: ADMIN, tenant_id: F62A.TENANT } } as never;
    await expect(reports.report(req, {})).resolves.toMatchObject({
      data: [],
      meta: { total: 0 },
    });
    await expect(
      reports.report(req, { organization_id: F62A.LEAF_A }),
    ).resolves.toMatchObject({ data: [] });
    expect(authority.invoices.groupBy).not.toHaveBeenCalled();
  } finally {
    restore();
  }

  const tooMany = await f62Validate(
    f62PlainToInstance(F62LeafPageQueryDto, { limit: 101 }),
  );
  expect(tooMany.map((e) => e.property)).toContain('limit');
  const notALeaf = await f62Validate(
    f62PlainToInstance(F62LeafPageQueryDto, { organization_id: 'group-root' }),
  );
  expect(notALeaf.map((e) => e.property)).toContain('organization_id');
});
