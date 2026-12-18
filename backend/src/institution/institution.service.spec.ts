import { INSTITUTION_SETUP_CAPABILITIES as F62CAP } from '../common/capabilities/institution-model-setup.capabilities';
import * as F62 from '../organization/organization-institutions-spec-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { PrePrimaryService } from './services/pre-primary.service';
import { PrePrimaryAssessmentsService } from './services/pre-primary-assessments.service';
import { PrePrimaryMilestonesService } from './services/pre-primary-milestones.service';
import { PrePrimaryLogsService } from './services/pre-primary-logs.service';
import { PrismaService } from '../prisma/prisma.service';

describe('PrePrimaryService', () => {
  let service: PrePrimaryService;
  const tenantId = 'tenant-1';
  const userId = 'user-1';
  const profileWithTenant = { id: userId, tenant_id: tenantId };

  const mockPrisma = {
    // SEC-F8-SIB: default caller is tenant-wide staff (role row, no school).
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    profiles: { findUnique: jest.fn() },
    activity_assessments: {
      findMany: jest.fn(),
      create: jest.fn(),
      count: jest.fn(),
    },
    students: { findMany: jest.fn(), findFirst: jest.fn() },
    developmental_milestones: {
      findMany: jest.fn(),
      // R75: cross-tenant FK guard validates milestone_id in-tenant.
      findFirst: jest.fn().mockResolvedValue({ id: 'm1', tenant_id: 't1' }),
    },
    // R75: kcpe progress validates module_id in-tenant; tz for date helpers.
    kcpe_prep_modules: {
      findFirst: jest.fn().mockResolvedValue({ id: 'mod1', tenant_id: 't1' }),
    },
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    child_milestone_progress: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    daily_activity_reports: { findMany: jest.fn(), create: jest.fn() },
    feeding_logs: { findMany: jest.fn(), create: jest.fn() },
    nap_logs: { create: jest.fn() },
    toilet_training_logs: { findMany: jest.fn(), create: jest.fn() },
    staff: { findFirst: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PrePrimaryService,
        PrePrimaryAssessmentsService,
        PrePrimaryMilestonesService,
        PrePrimaryLogsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<PrePrimaryService>(PrePrimaryService);
    jest.clearAllMocks();
    // R16-01: pre-primary writes now FK-guard the body student_id; default to an
    // in-tenant student so the facade create/log tests reach the write.
    mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('findAll scopes to tenant via profile lookup', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.activity_assessments.findMany.mockResolvedValue([]);
    await service.findAll(userId);
    expect(mockPrisma.activity_assessments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: tenantId }),
      }),
    );
  });

  it('findAll throws ForbiddenException when profile has no tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({
      id: userId,
      tenant_id: null,
    });
    await expect(service.findAll(userId)).rejects.toThrow(ForbiddenException);
  });

  it('findAll filters by studentId when provided', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.activity_assessments.findMany.mockResolvedValue([]);
    await service.findAll(userId, 'student-1');
    expect(mockPrisma.activity_assessments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: tenantId,
          student_id: 'student-1',
        }),
      }),
    );
  });

  it('findAll: student projection is a narrow name-only select (no PII)', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.activity_assessments.findMany.mockResolvedValue([]);
    await service.findAll(userId);
    const arg = mockPrisma.activity_assessments.findMany.mock.calls[0][0];
    const students = arg.include.students;
    // Whole-row include leak gone; UI renders only the name.
    expect(students.include).toBeUndefined();
    expect(students.select).toEqual({
      id: true,
      first_name: true,
      last_name: true,
    });
    for (const banned of [
      'date_of_birth',
      'national_id',
      'guardian_name',
      'guardian_email',
      'guardian_phone',
      'profiles',
    ]) {
      expect(students.select[banned]).toBeUndefined();
    }
  });

  it('create scopes to tenant and sets assessed_by', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.activity_assessments.create.mockResolvedValue({ id: 'a1' });
    await service.create(userId, {
      student_id: 'student-1',
      activity_type: 'play',
    } as any);
    expect(mockPrisma.activity_assessments.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: tenantId,
          assessed_by: userId,
        }),
      }),
    );
  });

  it('getStats returns statistics scoped to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.activity_assessments.count
      .mockResolvedValueOnce(50) // totalAssessments
      .mockResolvedValueOnce(10) // recentActivity
      .mockResolvedValueOnce(6) // todayActivities
      .mockResolvedValueOnce(18); // highEngagement
    const result = await service.getStats(userId);
    expect(result).toEqual(
      expect.objectContaining({
        totalAssessments: 50,
        recentActivity: 10,
        todayActivities: 6,
        highEngagement: 18,
      }),
    );
  });

  it('getActiveStudents scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.students.findMany.mockResolvedValue([]);
    await service.getActiveStudents(userId);
    expect(mockPrisma.students.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: tenantId }),
      }),
    );
  });

  it('getMilestones scopes to tenant and filters by domain', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.developmental_milestones.findMany.mockResolvedValue([]);
    await service.getMilestones(userId, 'motor');
    expect(mockPrisma.developmental_milestones.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: tenantId,
          domain: 'motor',
        }),
      }),
    );
  });

  it('recordMilestoneProgress creates new record when none exists', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    mockPrisma.students.findFirst.mockResolvedValue({ id: 'student-1' });
    mockPrisma.child_milestone_progress.findFirst.mockResolvedValue(null);
    mockPrisma.child_milestone_progress.create.mockResolvedValue({
      id: 'mp-1',
    });
    await service.recordMilestoneProgress(userId, {
      student_id: 'student-1',
      milestone_id: 'milestone-1',
      status: 'achieved',
    } as any);
    expect(mockPrisma.child_milestone_progress.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: tenantId,
          assessed_by: 'staff-1',
        }),
      }),
    );
  });

  it('recordMilestoneProgress updates existing record', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
    mockPrisma.students.findFirst.mockResolvedValue({ id: 'student-1' });
    mockPrisma.child_milestone_progress.findFirst.mockResolvedValue({
      id: 'existing-1',
    });
    mockPrisma.child_milestone_progress.update.mockResolvedValue({
      id: 'existing-1',
    });
    await service.recordMilestoneProgress(userId, {
      student_id: 'student-1',
      milestone_id: 'milestone-1',
      status: 'in_progress',
    } as any);
    expect(mockPrisma.child_milestone_progress.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'existing-1', tenant_id: 'tenant-1' },
      }),
    );
    expect(mockPrisma.child_milestone_progress.create).not.toHaveBeenCalled();
  });
});

// ── Feature 62 D3 anchor (features/feature-62-institution-model.md) ──────────
// The legacy institution-level services above (pre-primary, primary, JSS,
// secondary) never read a taxonomy value. Classification lives in versioned
// taxonomy rows on the school leaf, and the taxonomy service is the only
// place a type change happens: it records classification and admits nothing.
// Written, not run.
it('BP-BLUEPRINT-0495-001 BP-BLUEPRINT-0495-AC-001: Changing institution type enables nothing', async () => {
  const admitted = [
    ...F62.ALL_SETUP_OPERATIONS,
    'institution_model.tier.university',
  ];
  const s = F62.buildServices(
    F62.OWNER_TENANT_WIDE,
    F62.activationSource(admitted),
  );
  const created = await s.institutions.create(
    F62.actor,
    F62.createDto({ institution_type: 'PRIMARY' }),
    'f62-0495-create',
  );
  const leaf = created.organization_id;
  expect(created.enabled_operations).toEqual([]);

  const probes = [
    'institution.pre_primary.assessment.create',
    'institution_model.discovery.list',
    'university.records.read',
    'university.transcript.export',
    'tvet.competency.job.run',
    'communications.provider.dispatch',
  ];
  const before = await Promise.all(
    probes.map((op) => s.taxonomy.operationAccess(F62.actor, leaf, op)),
  );

  for (const [n, institution_type] of (
    ['UNIVERSITY', 'SECONDARY'] as const
  ).entries()) {
    const appended = await s.taxonomy.append(
      F62.actor,
      leaf,
      {
        intent_id: `86000000-0000-4000-8000-00000000000${n + 1}`,
        base_version_no: n + 1,
        institution_type,
      } as never,
      `f62-0495-append-${n}`,
    );
    expect(appended.version_no).toBe(n + 2);
    expect(appended.enabled_operations).toEqual([]);
    for (const [i, op] of probes.entries()) {
      const verdict = await s.taxonomy.operationAccess(F62.actor, leaf, op);
      expect(verdict.allowed).toBe(false);
      expect(before[i].allowed).toBe(false);
    }
  }

  // An admitted setup operation keeps exactly its prior verdict.
  await expect(
    s.taxonomy.operationAccess(F62.actor, leaf, F62CAP.POLICY_PUBLISH),
  ).resolves.toMatchObject({ allowed: true });

  const page = await s.taxonomy.list(F62.actor, leaf, { limit: 100 });
  expect(
    page.items.map((i: { version_no: number }) => i.version_no).sort(),
  ).toEqual([1, 2, 3]);
  // The creation-intent replay lookup is tenant-level by design (no leaf
  // exists before the first write; organization-institutions.service.ts
  // findPrior). It is still pinned to the tenant and the CREATE operation;
  // every other taxonomy read is leaf-scoped.
  const isCreationIntentLookup = (c: (typeof s.calls)[number]) =>
    (c.where as { operation_id?: string } | undefined)?.operation_id ===
    F62CAP.CREATE;
  const taxonomyReads = s.calls.filter(
    (c) => c.model === 'institution_taxonomy_versions' && c.op !== 'create',
  );
  for (const lookup of taxonomyReads.filter(isCreationIntentLookup)) {
    expect(lookup.where).toMatchObject({
      tenant_id: F62.TENANT,
      operation_id: F62CAP.CREATE,
    });
  }
  const reads = taxonomyReads.filter((c) => !isCreationIntentLookup(c));
  expect(reads.length).toBeGreaterThan(0);
  for (const read of reads) {
    expect(read.where).toMatchObject({
      tenant_id: F62.TENANT,
      organization_id: leaf,
    });
  }
});
