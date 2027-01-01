import { overrideInstitutionAuthorityForTest as f62OverrideAuthority } from './organization-authority.spec-fixture';
import { plainToInstance as f62PlainToInstance } from 'class-transformer';
import { validate as f62Validate } from 'class-validator';
import {
  INSTITUTION_AUTHORITY_OPERATIONS as F62OPS,
  assertCurrentAssignment as f62AssertCurrentAssignment,
} from '../common/capabilities/institution-model-authority.capabilities';
import { InstitutionModelStaffAssignmentCreateDto as F62AssignmentCreateDto } from './dto/organization-authority.dto';
import { OrganizationStaffAssignmentsController as F62StaffAssignmentsController } from './organization-staff-assignments.controller';
import { OrganizationStaffAssignmentsService as F62StaffAssignmentsService } from './organization-staff-assignments.service';
import * as F62A from './organization-authority.spec-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { InitializeOrgDto } from './dto/initialize-org.dto';
import { OrganizationController } from './organization.controller';
import { OrganizationReferenceController } from './organization-reference.controller';
import { OrganizationService } from './organization.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('OrganizationController', () => {
  let controller: OrganizationController;
  let reference: OrganizationReferenceController;
  let service: typeof mockService;

  const mockService = {
    getOrgMetrics: jest.fn(),
    initializeOrganization: jest.fn(),
    getOrganizationById: jest.fn(),
    getSchoolBasic: jest.fn(),
  };

  const user = { sub: 'u1', email: 'signed@example.test', tenant_id: 't1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrganizationController, OrganizationReferenceController],
      providers: [{ provide: OrganizationService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<OrganizationController>(OrganizationController);
    reference = module.get<OrganizationReferenceController>(
      OrganizationReferenceController,
    );
    service = mockService;
    // getLocales/getCountryPresets moved to OrganizationReferenceController;
    // bridge them so the existing direct-call tests exercise the real handlers.
    (controller as any).getLocales = () => reference.getLocales();
    (controller as any).getCountryPresets = () => reference.getCountryPresets();
  });

  afterEach(() => jest.clearAllMocks());

  describe('GET endpoints', () => {
    it('should get org metrics', async () => {
      service.getOrgMetrics.mockResolvedValue({ students: 100 });
      expect(await controller.getOrgMetrics(user)).toEqual({ students: 100 });
    });

    it('should get locales', () => {
      const locales = controller.getLocales();
      expect(locales).toHaveLength(3);
      expect(locales[0].locale_code).toBe('en');
    });

    it('should get country presets', () => {
      const presets = controller.getCountryPresets();
      expect(presets.length).toBeGreaterThan(0);
    });

    it('should get current org', () => {
      service.getOrganizationById.mockResolvedValue({ name: 'Test Org' });
      expect(controller.getCurrentOrganization(user)).resolves.toEqual({
        name: 'Test Org',
      });
    });

    it('should get school basic info', async () => {
      service.getSchoolBasic.mockResolvedValue({ id: 's1', name: 'School A' });
      const result = await controller.getSchoolBasic(user, 's1');
      expect(service.getSchoolBasic).toHaveBeenCalledWith('t1', 's1', 'u1');
      expect(result).toEqual({ id: 's1', name: 'School A' });
    });

    it('should throw 404 when school basic not found', async () => {
      service.getSchoolBasic.mockResolvedValue(null);
      await expect(controller.getSchoolBasic(user, 's1')).rejects.toThrow(
        'School not found',
      );
    });

    it('should throw when tenant_id missing on school basic', async () => {
      await expect(
        controller.getSchoolBasic({ sub: 'u1' } as any, 's1'),
      ).rejects.toThrow('Tenant ID required');
    });
  });

  describe('POST endpoints', () => {
    it('should initialize organization', async () => {
      service.initializeOrganization.mockResolvedValue({ tenantId: 't1' });
      const dto: any = {
        orgName: 'Test',
        email: 'a@b.com',
        principalName: 'Admin',
      };
      expect(await controller.initializeOrganization(user, dto)).toEqual({
        tenantId: 't1',
      });
      expect(service.initializeOrganization).toHaveBeenCalledWith(
        dto,
        'u1',
        'signed@example.test',
        'Admin',
        undefined,
      );
    });

    it('rejects setup when the authenticated identity has no email', async () => {
      await expect(
        controller.initializeOrganization({ sub: 'u1' }, {
          orgName: 'Test',
          email: 'untrusted@example.test',
        } as any),
      ).rejects.toThrow(/authenticated account email/i);
      expect(service.initializeOrganization).not.toHaveBeenCalled();
    });

    it('does not log PII (DTO contact fields / full user object) on initialize', async () => {
      service.initializeOrganization.mockResolvedValue({ tenantId: 't1' });
      const logSpy = jest
        .spyOn((controller as any).logger, 'log')
        .mockImplementation(() => undefined);
      const dto: any = {
        setupType: 'standalone',
        orgName: 'Test',
        email: 'secret@b.com',
        phone: '+254700000000',
        address: '1 Privacy Lane',
        postalCode: '00100',
        principalName: 'Jane Principal',
      };
      await controller.initializeOrganization(user, dto);
      const logged = logSpy.mock.calls.map((c) => String(c[0])).join('\n');
      expect(logged).not.toContain('secret@b.com');
      expect(logged).not.toContain('+254700000000');
      expect(logged).not.toContain('1 Privacy Lane');
      expect(logged).not.toContain('00100');
      expect(logged).not.toContain('Jane Principal');
      // breadcrumb keeps only non-PII identifiers
      expect(logged).toContain('standalone');
      logSpy.mockRestore();
    });
  });

  describe('getLocales', () => {
    it('should return supported locales', () => {
      const result = controller.getLocales();
      expect(result).toBeInstanceOf(Array);
      expect(result[0].locale_code).toBe('en');
    });
  });

  describe('getCountryPresets', () => {
    it('should return country presets', () => {
      const result = controller.getCountryPresets();
      expect(result[0].country_code).toBe('KE');
    });
  });

  describe('getCurrentOrganization', () => {
    it('should return null when no tenant_id', () => {
      const result = controller.getCurrentOrganization({ sub: 'u1' });
      expect(result).toBeNull();
    });
  });

  describe('getOrgMetrics', () => {
    it('should throw when tenant_id missing', async () => {
      await expect(
        controller.getOrgMetrics({ sub: 'u1' } as any),
      ).rejects.toThrow();
    });
  });

  describe('initializeOrg branch: missing principalName', () => {
    it('falls back to principal name "Admin" and binds the authenticated email, not the body email', async () => {
      service.initializeOrganization.mockResolvedValue({ tenantId: 't9' });
      const dto = Object.assign(new InitializeOrgDto(), {
        orgName: 'Test',
        email: '',
        principalName: '',
      });
      await expect(
        controller.initializeOrganization(user, dto),
      ).resolves.toEqual({ tenantId: 't9' });
      expect(service.initializeOrganization).toHaveBeenCalledWith(
        dto,
        'u1',
        'signed@example.test',
        'Admin',
        undefined,
      );
    });
  });

  it('getOrgMetrics — falsy tenant_id is refused with 400 before any read', async () => {
    await expect(
      controller.getOrgMetrics({ sub: 'u1', tenant_id: '' }),
    ).rejects.toThrow(new BadRequestException('Tenant ID required'));
    expect(service.getOrgMetrics).not.toHaveBeenCalled();
  });

  it('getCurrentOrganization — with tenant_id reads exactly the caller tenant', async () => {
    service.getOrganizationById.mockResolvedValue({ name: 'Org' });
    const result = controller.getCurrentOrganization({
      sub: 'u1',
      tenant_id: 't1',
    });
    await expect(result).resolves.toEqual({ name: 'Org' });
    expect(service.getOrganizationById).toHaveBeenCalledWith('t1');
  });

  it('initializeOrganization with an empty sub and no email is refused before any write', async () => {
    await expect(
      controller.initializeOrganization({ sub: '' }, new InitializeOrgDto()),
    ).rejects.toThrow(BadRequestException);
    expect(service.initializeOrganization).not.toHaveBeenCalled();
  });
});

// ── Feature 62 D4 anchor (features/feature-62-institution-model.md) ──────────
// Through the routes: POST /organization/staff-assignments and
// POST /organization/staff-assignments/:id/revocation. Two leaf assignments,
// one revoked: only the still-current one permits its exact operation, and
// the create DTO accepts only an assignable operation with a strict ISO
// window. Written, not run.
it('BP-BLUEPRINT-0501-ASSIGNMENT-001 BP-BLUEPRINT-0501-ASSIGNMENT-AC-001: Only the still-current staff assignment permits its operation', async () => {
  const LEAF_ADMIN = '8f000000-0000-4000-8000-000000000001';
  const STAFF = '8f000000-0000-4000-8000-000000000002';
  const restore = f62OverrideAuthority({
    [F62OPS.STAFF_ASSIGNMENT_CREATE]: ['principal'],
    [F62OPS.STAFF_ASSIGNMENT_REVOKE]: ['principal'],
    [F62OPS.STAFF_ASSIGNMENT_READ]: ['principal'],
  });
  try {
    const prisma = F62A.createAuthorityPrisma();
    F62A.grantRole(prisma, LEAF_ADMIN, F62A.LEAF_A, 'principal');
    F62A.grantRole(prisma, LEAF_ADMIN, F62A.LEAF_B, 'principal');
    prisma.staff.rows.push({
      id: 'directory-entry',
      tenant_id: F62A.TENANT,
      organization_id: F62A.GROUP_ROOT,
      user_id: STAFF,
    });
    const controller = new F62StaffAssignmentsController(
      new F62StaffAssignmentsService(prisma),
    );
    const req = F62A.provenRequest(LEAF_ADMIN) as never;
    const body = (organization_id: string, intent_id: string) =>
      ({
        organization_id,
        intent_id,
        staff_user_id: STAFF,
        operation_id: F62OPS.COMMUNICATION_COMPOSE,
        effective_from: '2026-01-01T00:00:00Z',
      }) as never;

    const a = await controller.create(
      req,
      body(F62A.LEAF_A, '8f000000-0000-4000-8000-0000000000a1'),
    );
    await controller.create(
      req,
      body(F62A.LEAF_B, '8f000000-0000-4000-8000-0000000000b1'),
    );
    await controller.revoke(req, a.id, {
      organization_id: F62A.LEAF_A,
      intent_id: '8f000000-0000-4000-8000-0000000000a2',
      reason: 'moved',
    });

    const staff = {
      tenantId: F62A.TENANT,
      userId: STAFF,
      secondFactorVerified: true,
    };
    const at = new Date('2026-06-01T00:00:00Z');
    const status = async (leaf: string, op: string) =>
      (
        await F62A.statusOf(
          f62AssertCurrentAssignment(prisma, staff, leaf, op as never, at),
        )
      ).status;
    expect(await status(F62A.LEAF_A, F62OPS.COMMUNICATION_COMPOSE)).toBe(403);
    expect(await status(F62A.LEAF_B, F62OPS.COMMUNICATION_COMPOSE)).toBe(200);
    expect(await status(F62A.LEAF_B, F62OPS.COMMUNICATION_DISPATCH)).toBe(403);
    expect(await status(F62A.LEAF_C, F62OPS.COMMUNICATION_COMPOSE)).toBe(403);

    // A group-root role row cannot create an assignment through the route.
    const groupReq = { user: { sub: STAFF, tenant_id: F62A.TENANT } } as never;
    F62A.grantRole(prisma, STAFF, F62A.GROUP_ROOT, 'principal');
    expect(
      (
        await F62A.statusOf(
          controller.create(
            groupReq,
            body(F62A.LEAF_C, '8f000000-0000-4000-8000-0000000000c1'),
          ),
        )
      ).status,
    ).toBe(403);
  } finally {
    restore();
  }

  const merchantOp = await f62Validate(
    f62PlainToInstance(F62AssignmentCreateDto, {
      organization_id: F62A.LEAF_A,
      intent_id: '8f000000-0000-4000-8000-0000000000d1',
      staff_user_id: STAFF,
      operation_id: F62OPS.MERCHANT_BINDING_APPROVE,
      effective_from: '2026-01-01T00:00:00Z',
    }),
  );
  expect(merchantOp.map((e) => e.property)).toContain('operation_id');
  const looseDate = await f62Validate(
    f62PlainToInstance(F62AssignmentCreateDto, {
      organization_id: F62A.LEAF_A,
      intent_id: '8f000000-0000-4000-8000-0000000000d2',
      staff_user_id: STAFF,
      operation_id: F62OPS.COMMUNICATION_COMPOSE,
      effective_from: 'next monday',
    }),
  );
  expect(looseDate.map((e) => e.property)).toContain('effective_from');
});
