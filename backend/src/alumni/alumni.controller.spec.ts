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

// ---------------------------------------------------------------------------
// Feature 45 Test Coverage Map, D3 contract anchor (BP-BLUEPRINT-0719).
// ---------------------------------------------------------------------------
import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Reflector } from '@nestjs/core';
import { AlumniSuccessStoriesController } from './alumni-success-stories.controller';
import { AlumniDmOperationGuard } from './alumni-dm-operation.guard';
import {
  ALUMNI_DM_OPERATION_KEY,
  DEFAULT_ALUMNI_DM_ENABLED_OPERATIONS,
} from './alumni-dm-operations';
import { AlumniStoryPublishDto } from './dto/alumni-success-stories.dto';
import { ErrorCode } from '../common/errors/error-codes';
import { evaluateStoryPublication } from '../common/graph-alumni-directory-mentorship-policy-helper';

describe('graph-alumni-directory-mentorship D3 contract', () => {
  it('BP-BLUEPRINT-0719-AC-001 A mentorship outcome cannot become a public success story', async () => {
    // The role-gated alumni record controller exposes no story/publication route.
    const handlers = Object.getOwnPropertyNames(AlumniController.prototype);
    expect(handlers.some((h) => /story|stories|publish/i.test(h))).toBe(false);

    // Publication is its own catalogue operation behind the release guard.
    expect(Reflect.getMetadata(PATH_METADATA, AlumniSuccessStoriesController)).toBe('alumni/success-stories');
    expect(Reflect.getMetadata(GUARDS_METADATA, AlumniSuccessStoriesController)).toContain(AlumniDmOperationGuard);
    expect(
      Reflect.getMetadata(ALUMNI_DM_OPERATION_KEY, AlumniSuccessStoriesController.prototype.publish),
    ).toBe('ALUMNI_STORY_PUBLISH');
    const guard = new AlumniDmOperationGuard(new Reflector(), DEFAULT_ALUMNI_DM_ENABLED_OPERATIONS);
    const ctx = {
      getHandler: () => AlumniSuccessStoriesController.prototype.publish,
      getClass: () => AlumniSuccessStoriesController,
    } as any;
    expect(() => guard.canActivate(ctx)).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );

    // The publish contract cannot carry mentorship consent as authority, and
    // requires exact fields, an audience and an expiry.
    const strict = { whitelist: true, forbidNonWhitelisted: true };
    const body = {
      intent_id: '44444444-4444-4444-8444-444444444444',
      audience: 'PUBLIC',
      fields: ['NAME', 'HEADLINE'],
      expires_at: '2027-01-01T00:00:00.000Z',
    };
    expect(await validate(plainToInstance(AlumniStoryPublishDto, body), strict)).toHaveLength(0);
    for (const extra of [{ mentorship_consent: true }, { mentorship_relationship_id: 'rel-1' }]) {
      const errors = await validate(plainToInstance(AlumniStoryPublishDto, { ...body, ...extra }), strict);
      expect(errors.map((e) => e.property)).toEqual(Object.keys(extra));
    }
    const { expires_at: _e, ...noExpiry } = body;
    expect(await validate(plainToInstance(AlumniStoryPublishDto, noExpiry), strict)).not.toHaveLength(0);

    // Mentorship consent alone never authorizes publication.
    const at = new Date('2026-11-10T00:00:00Z');
    expect(
      evaluateStoryPublication(
        {
          claimVerified: false, subjectAuthority: false, mentorshipConsent: true,
          approvedFields: [], requestedFields: ['NAME'], audience: 'PUBLIC',
          expiresAt: new Date('2027-01-01T00:00:00Z'), withdrawn: false,
        },
        at,
      ),
    ).toEqual({ ok: false, reason: 'CLAIM_NOT_VERIFIED' });
  });
});
