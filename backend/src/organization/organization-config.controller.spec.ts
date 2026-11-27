import { authenticatedRequestFixture } from '../../test/request-fixture';
import { plainToInstance as f62PlainToInstance } from 'class-transformer';
import { validate as f62Validate } from 'class-validator';
import {
  PagedSchoolQueryDto as F62PagedSchoolQueryDto,
  RecordOutcomeApprovalDto as F62RecordOutcomeApprovalDto,
  RecordSourceClaimDto as F62RecordSourceClaimDto,
} from '../institution-model/dto/institution-model.dto';
import * as F62IM from '../institution-model/institution-model.spec-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException as F62BadRequest,
  NotFoundException,
} from '@nestjs/common';
import { OrganizationConfigController } from './organization-config.controller';
import { OrganizationConfigService } from './organization-config.service';
import { OrganizationConfigWriteService } from './organization-config-write.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthUser } from '../auth/authenticated-request.interface';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';

describe('OrganizationConfigController', () => {
  let controller: OrganizationConfigController;

  const mockService = {
    getSchoolsWithCounts: jest.fn(),
    getCountryPreset: jest.fn(),
    getTenantConfig: jest.fn(),
  };

  const mockWriteService = {
    saveTenantConfig: jest.fn(),
    getTierDetails: jest.fn(),
  };

  const user: AuthUser = { sub: 'user-1', tenant_id: 'tenant-1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrganizationConfigController],
      providers: [
        { provide: OrganizationConfigService, useValue: mockService },
        {
          provide: OrganizationConfigWriteService,
          useValue: mockWriteService,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<OrganizationConfigController>(
      OrganizationConfigController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getSchoolsWithCounts', () => {
    it('delegates to the service with sub and jwt tenant', () => {
      const rows = [
        {
          id: 's1',
          name: 'Main',
          status: 'active',
          student_count: 1,
          staff_count: 2,
        },
      ];
      mockService.getSchoolsWithCounts.mockReturnValue(rows);

      // INV-TENANCY-013: the schools of the route-authorizing rows travel too.
      const organizationScope = { tenantWide: false, organizationIds: ['o1'] };
      const req = authenticatedRequestFixture({ user, organizationScope });

      const result = controller.getSchoolsWithCounts(user, req);

      expect(mockService.getSchoolsWithCounts).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        organizationScope,
      );
      expect(result).toBe(rows);
    });
  });

  describe('getCountryPreset', () => {
    it('delegates to the service with sub and jwt tenant', () => {
      const ref = { country_preset_id: 'KE' };
      mockService.getCountryPreset.mockReturnValue(ref);

      const result = controller.getCountryPreset(user);

      expect(mockService.getCountryPreset).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
      );
      expect(result).toBe(ref);
    });
  });

  describe('getTenantConfig', () => {
    it('delegates to the service with sub, path tenantId and jwt tenant', () => {
      const env = { config: { theme: 'dark' } };
      mockService.getTenantConfig.mockReturnValue(env);

      const result = controller.getTenantConfig(user, 'tenant-1');

      expect(mockService.getTenantConfig).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        'tenant-1',
      );
      expect(result).toBe(env);
    });
  });

  describe('getTierDetails', () => {
    it('delegates to the write service with sub and jwt tenant', () => {
      const details = { tier: 'premium', limits: {}, features: {} };
      mockWriteService.getTierDetails.mockReturnValue(details);

      const result = controller.getTierDetails(user);

      expect(mockWriteService.getTierDetails).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
      );
      expect(result).toBe(details);
    });
  });

  describe('saveTenantConfig', () => {
    it('persists the config envelope scoped to the caller tenant', async () => {
      const env = { config: { privacy: true } };
      mockWriteService.saveTenantConfig.mockResolvedValue(env);

      const result = await controller.saveTenantConfig(user, 'tenant-1', {
        config: { privacy: true },
      });

      expect(mockWriteService.saveTenantConfig).toHaveBeenCalledWith(
        'user-1',
        'tenant-1',
        { privacy: true },
        'tenant-1',
      );
      expect(result).toBe(env);
    });

    it('404s when the tenant is not the caller tenant', async () => {
      mockWriteService.saveTenantConfig.mockResolvedValue(null);

      await expect(
        controller.saveTenantConfig(user, 'other-tenant', { config: {} }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  // R121: the tenant-wide config WRITE must be admin-gated (was @SkipRoles —
  // any STUDENT/PARENT could clobber school-wide config).
  describe('@Roles metadata', () => {
    it('saveTenantConfig preserves advertised ORG_ADMIN access (no @SkipRoles)', () => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        OrganizationConfigController.prototype.saveTenantConfig,
      );
      expect(roles).toEqual([
        UserRole.ADMIN,
        UserRole.OWNER,
        UserRole.PRINCIPAL,
        UserRole.ORG_ADMIN,
      ]);
      const skip = Reflect.getMetadata(
        SKIP_ROLES_KEY,
        OrganizationConfigController.prototype.saveTenantConfig,
      );
      expect(skip).toBeUndefined();
      expect(roles).not.toContain(UserRole.STUDENT);
      expect(roles).not.toContain(UserRole.PARENT);
    });
  });
});

// ── Feature 62 D4 anchors (features/feature-62-institution-model.md) ─────────
// Saving a tenant config through this controller is never an approval or a
// promotion. The outcome-approval and source-claim routes of the
// institution-model controller are the only paths, and their DTOs reject
// anything outside the approved vocabularies. Written, not run.
const f62Intent = (n: number) =>
  `85000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function f62ConfigController(saved: Record<string, unknown>) {
  const write = {
    saveTenantConfig: jest.fn().mockResolvedValue({ config: saved }),
    getTierDetails: jest.fn(),
  };
  const controller = new OrganizationConfigController(
    { getTenantConfig: jest.fn() } as unknown as OrganizationConfigService,
    write as unknown as OrganizationConfigWriteService,
  );
  return { controller, write };
}

const f62User: AuthUser = { sub: F62IM.USER, tenant_id: F62IM.TENANT };

it('BP-BLUEPRINT-0493-001 BP-BLUEPRINT-0493-AC-001: Approving registration does not approve research, transcript, exams or TVET', async () => {
  const claimed = {
    approvals: { registration: 'approved', research: 'approved' },
  };
  const { controller, write } = f62ConfigController(claimed);
  await controller.saveTenantConfig(f62User, F62IM.TENANT, { config: claimed });
  expect(write.saveTenantConfig).toHaveBeenCalledWith(
    F62IM.USER,
    F62IM.TENANT,
    claimed,
    F62IM.TENANT,
  );

  const model = F62IM.buildInstitutionModel();
  const query = { organization_id: F62IM.SCHOOL };
  await expect(
    model.controller.outcomeAccess(F62IM.req as never, 'research', query),
  ).resolves.toMatchObject({ outcome: 'research', allowed: false });

  await model.controller.recordApproval(F62IM.req as never, {
    organization_id: F62IM.SCHOOL,
    intent_id: f62Intent(1),
    outcome: 'registration',
    scope: 'outcome',
    status: 'approved',
  });
  await expect(
    model.controller.outcomeAccess(F62IM.req as never, 'registration', query),
  ).resolves.toMatchObject({ outcome: 'registration', allowed: true });
  for (const outcome of [
    'research',
    'transcript',
    'exams',
    'tvet_competency',
  ]) {
    await expect(
      model.controller.outcomeAccess(F62IM.req as never, outcome, query),
    ).resolves.toMatchObject({ outcome, allowed: false });
  }
  expect(() =>
    model.controller.outcomeAccess(F62IM.req as never, 'university', query),
  ).toThrow(F62BadRequest);

  const familyWide = await f62Validate(
    f62PlainToInstance(F62RecordOutcomeApprovalDto, {
      organization_id: F62IM.SCHOOL,
      intent_id: f62Intent(2),
      outcome: 'tertiary',
      scope: 'outcome',
      status: 'approved',
    }),
  );
  expect(familyWide.map((e) => e.property)).toContain('outcome');
});

it('BP-BLUEPRINT-0494-001 BP-BLUEPRINT-0494-AC-001: Classification cannot be promoted without matrix evidence', async () => {
  const claimed = { classification: { 'CLAIM-REG-001': 'implemented' } };
  const { controller } = f62ConfigController(claimed);
  await controller.saveTenantConfig(f62User, F62IM.TENANT, { config: claimed });

  const model = F62IM.buildInstitutionModel();
  const claim = (intent: string, over: Record<string, unknown> = {}) =>
    ({
      organization_id: F62IM.SCHOOL,
      intent_id: intent,
      claim_id: 'CLAIM-REG-001',
      source_class: 'candidate' as const,
      source_trace: ['BLUEPRINT.md#chapter-19'],
      ...over,
    }) as never;

  await expect(
    model.controller.recordClaim(
      F62IM.req as never,
      claim(f62Intent(3), { requested_status: 'approved' }),
    ),
  ).rejects.toMatchObject({
    response: { refusal: 'matrix_evidence_required' },
  });
  expect(model.rowsOf('institution_source_claims')).toHaveLength(0);

  const unknownClass = await f62Validate(
    f62PlainToInstance(
      F62RecordSourceClaimDto,
      claim(f62Intent(4), { source_class: 'implemented' }),
    ),
  );
  expect(unknownClass.map((e) => e.property)).toContain('source_class');
  const unknownStatus = await f62Validate(
    f62PlainToInstance(
      F62RecordSourceClaimDto,
      claim(f62Intent(5), { requested_status: 'live' }),
    ),
  );
  expect(unknownStatus.map((e) => e.property)).toContain('requested_status');
  const tooMany = await f62Validate(
    f62PlainToInstance(F62PagedSchoolQueryDto, {
      organization_id: F62IM.SCHOOL,
      limit: 101,
    }),
  );
  expect(tooMany.map((e) => e.property)).toContain('limit');

  await model.controller.recordClaim(
    F62IM.req as never,
    claim(f62Intent(6), {
      source_class: 'normative',
      requested_status: 'approved',
      matrix_evidence_ref: 'MATRIX-ROW-7',
    }),
  );
  await expect(
    model.controller.replayClaims(F62IM.req as never, {
      organization_id: F62IM.SCHOOL,
      limit: 100,
      page: 1,
    }),
  ).resolves.toMatchObject({ scanned: 1, refusals: [] });
});
