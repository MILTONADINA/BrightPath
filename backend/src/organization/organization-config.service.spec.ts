import { UnprocessableEntityException as F62Unprocessable } from '@nestjs/common';
import * as F62IM from '../institution-model/institution-model.spec-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { OrganizationConfigService } from './organization-config.service';
import { PrismaService } from '../prisma/prisma.service';

/** A tenant-wide grant (organization_id IS NULL): INV-TENANCY-013 adds no school predicate. */
const TENANT_WIDE = { tenantWide: true, organizationIds: [] as string[] };

describe('OrganizationConfigService', () => {
  let service: OrganizationConfigService;

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    tenants: { findUnique: jest.fn() },
    schools: { findMany: jest.fn() },
    students: { groupBy: jest.fn() },
    staff: { groupBy: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrganizationConfigService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<OrganizationConfigService>(OrganizationConfigService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ── getSchoolsWithCounts ────────────────────────────────────────────
  describe('getSchoolsWithCounts', () => {
    it('returns schools with student/staff counts using the JWT tenant', async () => {
      mockPrisma.schools.findMany.mockResolvedValue([
        { id: 's1', name: 'Main', is_active: true, organization_id: 'o1' },
        { id: 's2', name: 'Branch', is_active: false, organization_id: 'o2' },
      ]);
      mockPrisma.students.groupBy.mockResolvedValue([
        { organization_id: 'o1', _count: { id: 30 } },
      ]);
      mockPrisma.staff.groupBy.mockResolvedValue([
        { organization_id: 'o1', _count: { id: 5 } },
      ]);

      const result = await service.getSchoolsWithCounts(
        'user-1',
        'tenant-1',
        TENANT_WIDE,
      );

      // JWT tenant used directly — no profile lookup
      expect(mockPrisma.profiles.findUnique).not.toHaveBeenCalled();
      expect(result).toEqual([
        {
          id: 's1',
          name: 'Main',
          status: 'active',
          student_count: 30,
          staff_count: 5,
        },
        {
          id: 's2',
          name: 'Branch',
          status: 'inactive',
          student_count: 0,
          staff_count: 0,
        },
      ]);
    });

    it('resolves tenant from profiles when JWT has no tenant_id', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-9',
      });
      mockPrisma.schools.findMany.mockResolvedValue([]);
      mockPrisma.students.groupBy.mockResolvedValue([]);
      mockPrisma.staff.groupBy.mockResolvedValue([]);

      const result = await service.getSchoolsWithCounts(
        'user-1',
        undefined,
        TENANT_WIDE,
      );

      expect(mockPrisma.profiles.findUnique).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        select: { tenant_id: true },
      });
      expect(mockPrisma.schools.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 'tenant-9' } }),
      );
      expect(result).toEqual([]);
    });

    it('returns [] when no tenant resolves', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);

      const result = await service.getSchoolsWithCounts('user-1');

      expect(result).toEqual([]);
      expect(mockPrisma.schools.findMany).not.toHaveBeenCalled();
    });

    it('returns [] when profile exists but tenant_id is null', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });

      const result = await service.getSchoolsWithCounts('user-1');

      expect(result).toEqual([]);
    });
  });

  // ── getCountryPreset ────────────────────────────────────────────────
  describe('getCountryPreset', () => {
    it('returns the tenant country_preset_id', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({
        country_preset_id: 'KE',
      });

      const result = await service.getCountryPreset('user-1', 'tenant-1');

      expect(result).toEqual({ country_preset_id: 'KE' });
    });

    it('returns null country_preset_id when unset on the tenant', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({
        country_preset_id: null,
      });

      const result = await service.getCountryPreset('user-1', 'tenant-1');

      expect(result).toEqual({ country_preset_id: null });
    });

    it('returns null country_preset_id when tenant row missing', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue(null);

      const result = await service.getCountryPreset('user-1', 'tenant-1');

      expect(result).toEqual({ country_preset_id: null });
    });

    it('returns null country_preset_id when no tenant resolves', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);

      const result = await service.getCountryPreset('user-1');

      expect(result).toEqual({ country_preset_id: null });
      expect(mockPrisma.tenants.findUnique).not.toHaveBeenCalled();
    });
  });

  // ── getTenantConfig ─────────────────────────────────────────────────
  describe('getTenantConfig', () => {
    it('returns the config envelope from tenants.settings.config', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({
        settings: { config: { theme: 'dark', locale: 'en' } },
      });

      const result = await service.getTenantConfig(
        'user-1',
        'tenant-1',
        'tenant-1',
      );

      expect(result).toEqual({ config: { theme: 'dark', locale: 'en' } });
    });

    it('returns empty config when settings has no config key', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({ settings: {} });

      const result = await service.getTenantConfig(
        'user-1',
        'tenant-1',
        'tenant-1',
      );

      expect(result).toEqual({ config: {} });
    });

    it('returns empty config when settings is null', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({ settings: null });

      const result = await service.getTenantConfig(
        'user-1',
        'tenant-1',
        'tenant-1',
      );

      expect(result).toEqual({ config: {} });
    });

    it('returns empty config when tenant row missing', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue(null);

      const result = await service.getTenantConfig(
        'user-1',
        'tenant-1',
        'tenant-1',
      );

      expect(result).toEqual({ config: {} });
    });

    it('refuses cross-tenant reads (requested != resolved)', async () => {
      const result = await service.getTenantConfig(
        'user-1',
        'other-tenant',
        'tenant-1',
      );

      expect(result).toEqual({ config: {} });
      expect(mockPrisma.tenants.findUnique).not.toHaveBeenCalled();
    });

    it('returns empty config when no tenant resolves', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(null);

      const result = await service.getTenantConfig('user-1', 'tenant-1');

      expect(result).toEqual({ config: {} });
      expect(mockPrisma.tenants.findUnique).not.toHaveBeenCalled();
    });

    it('resolves tenant from profile then matches requested tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-7',
      });
      mockPrisma.tenants.findUnique.mockResolvedValue({
        settings: { config: { a: 1 } },
      });

      const result = await service.getTenantConfig('user-1', 'tenant-7');

      expect(result).toEqual({ config: { a: 1 } });
    });
  });
});

// ── Feature 62 D3 anchors (features/feature-62-institution-model.md) ─────────
// The tenant config envelope this service reads is opaque data: it can CLAIM
// an outcome approval or a classification promotion but it grants neither.
// The authority lives in the feature-62 institution-model services, which
// read with explicit tenant + school predicates. Written, not run (owner
// order 2026-11-10).
const f62Intent = (n: number) =>
  `84000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function f62ConfigClaiming(config: Record<string, unknown>) {
  const prisma = {
    profiles: { findUnique: jest.fn() },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ settings: { config } }),
    },
  };
  return {
    prisma,
    service: new OrganizationConfigService(prisma as unknown as PrismaService),
  };
}

it('BP-BLUEPRINT-0493-001 BP-BLUEPRINT-0493-AC-001: Approving registration does not approve research, transcript, exams or TVET', async () => {
  const claimed = {
    approvals: {
      registration: 'approved',
      research: 'approved',
      family: 'tertiary',
    },
  };
  const { prisma, service } = f62ConfigClaiming(claimed);
  await expect(
    service.getTenantConfig(F62IM.USER, F62IM.TENANT, F62IM.TENANT),
  ).resolves.toEqual({ config: claimed });
  expect(prisma.tenants.findUnique).toHaveBeenCalledWith({
    where: { id: F62IM.TENANT },
    select: { settings: true },
  });

  const model = F62IM.buildInstitutionModel();
  // The config claim alone approves nothing, not even registration.
  await expect(
    model.approvals.accessFor(F62IM.schoolCtx, 'registration'),
  ).resolves.toMatchObject({ allowed: false });

  await model.approvals.recordApproval(F62IM.schoolCtx, {
    organization_id: F62IM.SCHOOL,
    intent_id: f62Intent(1),
    outcome: 'registration',
    scope: 'outcome',
    status: 'approved',
  });
  await expect(
    model.approvals.accessFor(F62IM.schoolCtx, 'registration'),
  ).resolves.toMatchObject({ outcome: 'registration', allowed: true });
  for (const outcome of [
    'research',
    'transcript',
    'exams',
    'tvet_competency',
  ] as const) {
    await expect(
      model.approvals.accessFor(F62IM.schoolCtx, outcome),
    ).resolves.toMatchObject({
      outcome,
      allowed: false,
      refusal: 'outcome_not_approved',
    });
  }

  const reads = model.calls.filter(
    (c) => c.model === 'institution_outcome_approvals' && c.op === 'findFirst',
  );
  expect(reads.length).toBeGreaterThan(0);
  for (const read of reads) {
    expect(read.where).toMatchObject({
      tenant_id: F62IM.TENANT,
      organization_id: F62IM.SCHOOL,
    });
  }
  expect(model.rowsOf('institution_outcome_approvals')).toHaveLength(1);
});

it('BP-BLUEPRINT-0494-001 BP-BLUEPRINT-0494-AC-001: Classification cannot be promoted without matrix evidence', async () => {
  const claimed = { classification: { 'CLAIM-REG-001': 'approved' } };
  const { service } = f62ConfigClaiming(claimed);
  await expect(
    service.getTenantConfig(F62IM.USER, F62IM.TENANT, F62IM.TENANT),
  ).resolves.toEqual({ config: claimed });

  const model = F62IM.buildInstitutionModel();
  const claim = (intent: string, over: Record<string, unknown>) =>
    ({
      organization_id: F62IM.SCHOOL,
      intent_id: intent,
      claim_id: 'CLAIM-REG-001',
      source_class: 'candidate' as const,
      source_trace: ['BLUEPRINT.md#chapter-19'],
      ...over,
    }) as never;

  await expect(
    model.claims.recordClaim(
      F62IM.schoolCtx,
      claim(f62Intent(2), { requested_status: 'approved' }),
    ),
  ).rejects.toMatchObject({
    response: { refusal: 'matrix_evidence_required' },
  });
  await expect(
    model.claims.recordClaim(
      F62IM.schoolCtx,
      claim(f62Intent(3), {
        source_class: 'sketch',
        requested_status: 'implemented',
      }),
    ),
  ).rejects.toBeInstanceOf(F62Unprocessable);
  expect(model.rowsOf('institution_source_claims')).toHaveLength(0);

  const stored = await model.claims.recordClaim(
    F62IM.schoolCtx,
    claim(f62Intent(4), {
      source_class: 'normative',
      requested_status: 'approved',
      matrix_evidence_ref: 'MATRIX-ROW-7',
    }),
  );
  expect(stored).toMatchObject({
    source_trace: ['BLUEPRINT.md#chapter-19'],
    requested_status: 'approved',
    matrix_evidence_ref: 'MATRIX-ROW-7',
  });
  const audit = model.calls.find((c) => c.model === 'audit_logs');
  expect(audit).toMatchObject({ op: 'create', inTransaction: true });
});
