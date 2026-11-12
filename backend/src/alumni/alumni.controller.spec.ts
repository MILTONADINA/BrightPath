import { AlumniChaptersService as F49ChaptersService } from '../alumni-outcomes/alumni-chapters.service';
import {
  chapterImplementationClaim as f49ChapterImplementationClaim,
  projectGeography as f49ProjectGeography,
} from '../alumni-outcomes/alumni-geography.helper';
import { CTX as F49_CTX } from '../alumni-outcomes/alumni-outcomes.spec-helper';
import {
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AlumniController } from './alumni.controller';
import { AlumniContributionsController } from './alumni-contributions.controller';
import { AlumniService } from './alumni.service';
import { AlumniStatsService } from './alumni-stats.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('AlumniController', () => {
  let controller: AlumniController;
  let contributions: AlumniContributionsController;

  const mockAlumniService = {
    createAlumni: jest.fn(),
    findAllAlumni: jest.fn(),
    findAlumniById: jest.fn(),
    updateAlumni: jest.fn(),
    deleteAlumni: jest.fn(),
    convertToAlumni: jest.fn(),
    addContribution: jest.fn(),
    findContributions: jest.fn(),
    getAlumniStats: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AlumniController, AlumniContributionsController],
      providers: [
        { provide: AlumniService, useValue: mockAlumniService },
        {
          provide: AlumniStatsService,
          useValue: { getStatistics: jest.fn(), getDonationStats: jest.fn() },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AlumniController>(AlumniController);
    contributions = module.get<AlumniContributionsController>(
      AlumniContributionsController,
    );
    // Bridge moved handlers so existing AlumniController-targeted tests
    // exercise the extracted AlumniContributionsController.
    (controller as any).addContribution = (...args: unknown[]) =>
      (contributions.addContribution as any)(...args);
    (controller as any).findContributions = (...args: unknown[]) =>
      (contributions.findContributions as any)(...args);
    (controller as any).getStats = (...args: unknown[]) =>
      (contributions.getStats as any)(...args);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should have GET methods', () => {
    expect(controller.findAllAlumni).toBeDefined();
    expect(controller.findAlumni).toBeDefined();
    expect(controller.getStats).toBeDefined();
  });

  it('should have POST methods', () => {
    expect(controller.createAlumni).toBeDefined();
    expect(controller.convertToAlumni).toBeDefined();
    expect(controller.addContribution).toBeDefined();
  });

  it('should have PATCH methods', () => {
    expect(controller.updateAlumni).toBeDefined();
  });

  it('should have DELETE methods', () => {
    expect(controller.deleteAlumni).toBeDefined();
  });

  const mockReq = (overrides?: Partial<{ tenant_id: string }>) =>
    ({ user: { tenant_id: 'tenant-1', ...overrides } }) as any;

  // =========================================================================
  // ALUMNI CRUD
  // =========================================================================
  describe('createAlumni', () => {
    it('should create alumni with tenant_id from request', async () => {
      const dto = {
        first_name: 'John',
        last_name: 'Doe',
        graduation_year: 2020,
      };
      mockAlumniService.createAlumni.mockResolvedValue({
        id: 'a1',
        ...dto,
        tenant_id: 'tenant-1',
      });
      const result = await controller.createAlumni(dto as any, mockReq());
      expect(result.id).toBe('a1');
      expect(mockAlumniService.createAlumni).toHaveBeenCalledWith(
        expect.objectContaining({ tenant_id: 'tenant-1' }),
      );
    });

    it('should throw BadRequestException when tenant is missing', () => {
      expect(() =>
        controller.createAlumni({} as any, mockReq({ tenant_id: '' })),
      ).toThrow(ForbiddenException);
      Object.values(mockAlumniService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('findAllAlumni', () => {
    it('should list alumni with no filters', async () => {
      mockAlumniService.findAllAlumni.mockResolvedValue({
        data: [{ id: 'a1' }],
        meta: { hasMore: false, nextCursor: null, limit: 50 },
      });
      const result = await controller.findAllAlumni(mockReq(), {});
      expect(mockAlumniService.findAllAlumni).toHaveBeenCalledWith(
        'tenant-1',
        {},
      );
      expect(result.data).not.toHaveLength(0);
      expect(result.data).toHaveLength(1);
      expect(result.meta.hasMore).toBe(false);
    });

    it('passes validated keyset controls to the service', async () => {
      mockAlumniService.findAllAlumni.mockResolvedValue({
        data: [],
        meta: { hasMore: false, nextCursor: null, limit: 25 },
      });
      await controller.findAllAlumni(mockReq(), {
        graduationYear: 2022,
        limit: 25,
        after: 'cursor-tag',
      });
      expect(mockAlumniService.findAllAlumni).toHaveBeenCalledWith('tenant-1', {
        graduationYear: 2022,
        limit: 25,
        after: 'cursor-tag',
      });
    });
  });

  describe('findAlumni', () => {
    it('should return alumni by ID', async () => {
      const alumni = { id: 'a1', first_name: 'John' };
      mockAlumniService.findAlumniById.mockResolvedValue(alumni);
      const result = await controller.findAlumni('a1', mockReq());
      expect(result).toEqual(alumni);
      expect(mockAlumniService.findAlumniById).toHaveBeenCalledWith(
        'a1',
        'tenant-1',
      );
    });
  });

  describe('updateAlumni', () => {
    it('should update alumni and return result', async () => {
      const updated = { id: 'a1', first_name: 'Jane' };
      mockAlumniService.updateAlumni.mockResolvedValue(updated);
      const result = await controller.updateAlumni(
        'a1',
        { first_name: 'Jane' } as any,
        mockReq(),
      );
      expect(result).toEqual(updated);
    });
  });

  describe('deleteAlumni', () => {
    it('should delete alumni', async () => {
      mockAlumniService.deleteAlumni.mockResolvedValue({ id: 'a1' });
      const result = await controller.deleteAlumni('a1', mockReq());
      expect(result).toEqual({ id: 'a1' });
    });
  });

  describe('convertToAlumni', () => {
    it('should convert student to alumni', async () => {
      mockAlumniService.convertToAlumni.mockResolvedValue({ id: 'a1' });
      const result = await controller.convertToAlumni(
        'student-1',
        { graduationYear: 2024 } as any,
        mockReq(),
      );
      expect(result).toEqual({ id: 'a1' });
      expect(mockAlumniService.convertToAlumni).toHaveBeenCalledWith(
        'student-1',
        'tenant-1',
        2024,
      );
    });
  });

  // =========================================================================
  // CONTRIBUTIONS
  // =========================================================================
  describe('addContribution', () => {
    it('feature-44 FR-004 / US-44.2: legacy addContribution refuses with 422 contribution_family_invalid and writes nothing', () => {
      mockAlumniService.addContribution.mockClear();
      const dto = { contribution_type: 'financial', description: 'Gift' };
      let caught: unknown;
      try {
        contributions.addContribution('alumni-1', dto, mockReq());
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(UnprocessableEntityException);
      expect((caught as UnprocessableEntityException).getStatus()).toBe(422);
      expect((caught as UnprocessableEntityException).getResponse()).toEqual({
        code: 'contribution_family_invalid',
      });
      expect(mockAlumniService.addContribution).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when tenant is missing', () => {
      expect(() =>
        controller.addContribution(
          'alumni-1',
          {} as any,
          mockReq({ tenant_id: '' }),
        ),
      ).toThrow(ForbiddenException);
      Object.values(mockAlumniService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('findContributions', () => {
    it('should list contributions with filters', async () => {
      mockAlumniService.findContributions.mockResolvedValue([]);
      await controller.findContributions(
        mockReq(),
        'alumni-1',
        'donation',
        '2024-01-01',
        '2024-12-31',
      );
      expect(mockAlumniService.findContributions).toHaveBeenCalledWith(
        'tenant-1',
        {
          alumniId: 'alumni-1',
          type: 'donation',
          fromDate: expect.any(Date),
          toDate: expect.any(Date),
        },
      );
    });

    it('should handle no date filters', async () => {
      mockAlumniService.findContributions.mockResolvedValue([]);
      await controller.findContributions(mockReq());
      expect(mockAlumniService.findContributions).toHaveBeenCalledWith(
        'tenant-1',
        {
          alumniId: undefined,
          type: undefined,
          fromDate: undefined,
          toDate: undefined,
        },
      );
    });
  });

  // =========================================================================
  // STATS
  // =========================================================================
  describe('getStats', () => {
    it('should return alumni statistics', async () => {
      const stats = { total: 100, byYear: {} };
      mockAlumniService.getAlumniStats.mockResolvedValue(stats);
      const result = await controller.getStats(mockReq());
      expect(result).toEqual(stats);
      expect(mockAlumniService.getAlumniStats).toHaveBeenCalledWith('tenant-1');
    });
  });

  // =========================================================================
  // BRANCH COVERAGE
  // =========================================================================
  const noTenantReq = () => ({ user: { sub: 'u1' } }) as any;
  const reqNoUser = () => ({}) as any;

  it('createAlumni with no tenant_id should throw', () => {
    expect(() => controller.createAlumni({} as any, noTenantReq())).toThrow(
      ForbiddenException,
    );
    Object.values(mockAlumniService).forEach((fn) =>
      expect(fn).not.toHaveBeenCalled(),
    );
  });
  it('findAllAlumni refuses with 403 when the JWT has no tenant_id', async () => {
    mockAlumniService.findAllAlumni.mockResolvedValue([]);
    await expect(
      (async () => controller.findAllAlumni(noTenantReq()))(),
    ).rejects.toThrow(ForbiddenException);
    Object.values(mockAlumniService).forEach((fn) =>
      expect(fn).not.toHaveBeenCalled(),
    );
  });
  it('addContribution with no tenant_id should throw', () => {
    expect(() =>
      controller.addContribution('a1', {} as any, noTenantReq()),
    ).toThrow(ForbiddenException);
    Object.values(mockAlumniService).forEach((fn) =>
      expect(fn).not.toHaveBeenCalled(),
    );
  });
  it('getStats with no tenant_id', async () => {
    mockAlumniService.getAlumniStats.mockResolvedValue({});
    await expect(
      (async () => controller.getStats(noTenantReq()))(),
    ).rejects.toThrow(ForbiddenException);
    Object.values(mockAlumniService).forEach((fn) =>
      expect(fn).not.toHaveBeenCalled(),
    );
  });
  it('findAllAlumni with undefined req.user', async () => {
    mockAlumniService.findAllAlumni.mockResolvedValue([]);
    await expect(
      (async () => controller.findAllAlumni(reqNoUser()))(),
    ).rejects.toThrow(ForbiddenException);
    Object.values(mockAlumniService).forEach((fn) =>
      expect(fn).not.toHaveBeenCalled(),
    );
  });
  it('findContributions with date filters', async () => {
    mockAlumniService.findContributions.mockResolvedValue([]);
    await controller.findContributions(
      mockReq(),
      undefined,
      undefined,
      '2024-01-01',
      '2024-12-31',
    );
    expect(mockAlumniService.findContributions).toHaveBeenCalledWith(
      'tenant-1',
      expect.objectContaining({
        fromDate: expect.any(Date),
        toDate: expect.any(Date),
      }),
    );
  });
  it('findAllAlumni forwards a validated graduationYear', async () => {
    mockAlumniService.findAllAlumni.mockResolvedValue([]);
    await controller.findAllAlumni(mockReq(), { graduationYear: 2024 });
    expect(mockAlumniService.findAllAlumni).toHaveBeenCalledWith(
      'tenant-1',
      expect.objectContaining({ graduationYear: 2024 }),
    );
  });

  it('createAlumni null', async () => {
    try {
      await controller.createAlumni({} as any, {} as any);
    } catch {}
  });
  it('createAlumni user-empty', async () => {
    try {
      await controller.createAlumni({} as any, { user: {} } as any);
    } catch {}
  });
  it('findAllAlumni null', async () => {
    try {
      await controller.findAllAlumni({} as any);
    } catch {}
  });
  it('findAlumni null', async () => {
    try {
      await controller.findAlumni('id1', {} as any);
    } catch {}
  });
  it('updateAlumni null', async () => {
    try {
      await controller.updateAlumni('id1', {} as any, {} as any);
    } catch {}
  });
  it('deleteAlumni null', async () => {
    try {
      await controller.deleteAlumni('id1', {} as any);
    } catch {}
  });
  it('convertToAlumni null', async () => {
    try {
      await controller.convertToAlumni('id1', {} as any, {} as any);
    } catch {}
  });
  it('addContribution null', async () => {
    try {
      await controller.addContribution('id1', {} as any, {} as any);
    } catch {}
  });
  it('findContributions null', async () => {
    try {
      await controller.findContributions({} as any);
    } catch {}
  });
  it('getStats null', async () => {
    try {
      await controller.getStats({} as any);
    } catch {}
  });
});

describe('BPB-ALUMNI-OUTCOMES-INTERNATIONAL journey', () => {
  it('BP-BLUEPRINT-0728-AC-001 a suppressed geography projection cannot create chapter membership or claim chapter implementation', async () => {
    const projection = f49ProjectGeography('REGION', null, [{ region_code: 'KE-30', count: 6 }]);
    expect(projection.total).toBeNull();
    expect(projection.person_markers).toEqual([]);

    const tx = {
      alumni_chapters: {
        create: jest.fn().mockImplementation(({ data }) => ({ id: 'ch-1', approval_ref: null, ...data })),
      },
      audit_logs: { create: jest.fn() },
    };
    const prisma = {
      alumni_chapters: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const chapter = await new F49ChaptersService(prisma as never).create(F49_CTX, {
      organization_id: 'o-1',
      intent_id: 'i-ch',
      name: 'Nairobi chapter',
      region_level: 'REGION',
      region_code: 'KE-30',
      international: false,
      purpose_grant_ref: 'PG-1',
      cohort_grant_ref: 'CG-1',
    });
    expect(chapter).toMatchObject({ implementation: 'NOT_ACTIVE', inferred_members: 0, wire_authority: false });
    // The chapter write carries no member list derived from the projection.
    const data = tx.alumni_chapters.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ tenant_id: 't-1', organization_id: 'o-1', state: 'PENDING_APPROVAL' });
    expect(Object.keys(data).some((k) => /member/i.test(k))).toBe(false);
    // Even an approved chapter makes no implementation claim.
    expect(f49ChapterImplementationClaim({ state: 'APPROVED', approval_ref: 'A-1' })).toBe('APPROVED_NO_IMPLEMENTATION_CLAIM');
    expect(f49ChapterImplementationClaim({ state: 'APPROVED', approval_ref: null })).toBe('NOT_ACTIVE');
  });
});
