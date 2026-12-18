import { PrismaService } from '../prisma/prisma.service';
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
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA } from '@nestjs/common/constants';
import { AlumniListQueryDto } from './dto/alumni-list-query.dto';
import { AlumniContributionReadQueryDto } from './dto/alumni-contribution-read.dto';
import { ConvertToAlumniDto, CreateContributionDto } from './dto/alumni.dto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AlumniRecordsService } from './alumni-records.service';
import type { AlumniEventsService } from './alumni-events.service';
import { UpdateAlumniDto } from './dto/alumni.dto';
import {
  ALUMNUS as BPB_ALUMNUS,
  buildConsentWorld,
  type FakePrisma,
  ROW_NOW,
  ROW_WINDOW,
  SCHOOL as BPB_SCHOOL,
  STUDENT as BPB_STUDENT,
  TENANT as BPB_TENANT,
} from './alumni-consent-fake.spec-helper';
import { linkAward, listAwardProjections } from './alumni-award-links.helper';
import { isPurposeAuthorized } from './alumni-purpose-grants.helper';
import { putContactPoint } from './alumni-contact-points.helper';
import { putFieldVisibility } from './alumni-field-visibility.helper';
import {
  ALUMNI_GRANT_PURPOSES,
  isConsentSource,
} from '../common/graph-alumni-profile-consent-policy-helper';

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

  // Contribution index rows for the feature 44 FR-005 legacy list routes.
  const mockPrisma = {
    alumni_contribution_families: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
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
        // Feature 44 FR-005: legacy contribution lists read the index directly.
        { provide: PrismaService, useValue: mockPrisma },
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

  it('routes each alumni handler under its HTTP verb', () => {
    const verb = (handler: object) =>
      Reflect.getMetadata(METHOD_METADATA, handler);
    const a = AlumniController.prototype;
    const c = AlumniContributionsController.prototype;
    expect(verb(a.findAllAlumni)).toBe(RequestMethod.GET);
    expect(verb(a.findAlumni)).toBe(RequestMethod.GET);
    expect(verb(c.getStats)).toBe(RequestMethod.GET);
    expect(verb(a.createAlumni)).toBe(RequestMethod.POST);
    expect(verb(a.convertToAlumni)).toBe(RequestMethod.POST);
    expect(verb(c.addContribution)).toBe(RequestMethod.POST);
    expect(verb(a.updateAlumni)).toBe(RequestMethod.PATCH);
    expect(verb(a.deleteAlumni)).toBe(RequestMethod.DELETE);
  });

  const ALUMNUS = '11111111-1111-4111-8111-111111111111';
  /** A caller carrying the RolesGuard-derived tenant-wide alumni scope. */
  const scopedReq = () =>
    ({
      user: { tenant_id: 'tenant-1' },
      organizationScope: { tenantWide: true, organizationIds: [] },
    }) as any;
  const mockReq = (overrides?: Partial<{ tenant_id: string }>) =>
    ({ user: { tenant_id: 'tenant-1', ...overrides } }) as any;

  // =========================================================================
  // ALUMNI CRUD
  // =========================================================================
  describe('createAlumni', () => {
    it('FR-002 answers RELEASE.OPERATION.DISABLED and never reaches the service', () => {
      let thrown: unknown;
      try {
        controller.createAlumni({} as never);
      } catch (error) {
        thrown = error;
      }
      expect(
        (thrown as { getResponse(): { code: string } }).getResponse().code,
      ).toBe('RELEASE.OPERATION.DISABLED');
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
    // Feature 48 FR-002: graduation conversion is replaced by private
    // eligibility plus a verified invitation; the legacy route converts nobody.
    it('FR-002 answers RELEASE.OPERATION.DISABLED and converts nobody', () => {
      let thrown: unknown;
      try {
        controller.convertToAlumni('student-1', {
          graduationYear: 2024,
        } as any);
      } catch (error) {
        thrown = error;
      }
      expect(
        (thrown as { getResponse(): { code: string } }).getResponse().code,
      ).toBe('RELEASE.OPERATION.DISABLED');
      expect(mockAlumniService.convertToAlumni).not.toHaveBeenCalled();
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
    // Feature 44 FR-005: the legacy list is one page of the contribution
    // index inside the caller's tenant and school scope.
    it('should list contributions with filters', async () => {
      await controller.findContributions(scopedReq(), {
        limit: 25,
        alumni_id: ALUMNUS,
        family: 'finance',
      });
      const args =
        mockPrisma.alumni_contribution_families.findMany.mock.calls[0][0];
      expect(args.where).toMatchObject({
        tenant_id: 'tenant-1',
        alumni_id: ALUMNUS,
        family: 'finance',
      });
      expect(mockAlumniService.findContributions).not.toHaveBeenCalled();
    });

    it('should handle no date filters', async () => {
      await controller.findContributions(scopedReq(), { limit: 25 });
      const args =
        mockPrisma.alumni_contribution_families.findMany.mock.calls[0][0];
      expect(args.where.tenant_id).toBe('tenant-1');
      expect(args.where).not.toHaveProperty('alumni_contribution_instants');
      expect(mockAlumniService.findContributions).not.toHaveBeenCalled();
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
    await controller.findContributions(scopedReq(), {
      limit: 25,
      from: '2024-01-01',
      to: '2024-12-31',
    });
    const args =
      mockPrisma.alumni_contribution_families.findMany.mock.calls[0][0];
    expect(args.where.alumni_contribution_instants.some).toMatchObject({
      tenant_id: 'tenant-1',
      local_value: { gte: '2024-01-01', lt: '2025-01-01' },
    });
  });
  it('findAllAlumni forwards a validated graduationYear', async () => {
    mockAlumniService.findAllAlumni.mockResolvedValue([]);
    await controller.findAllAlumni(mockReq(), { graduationYear: 2024 });
    expect(mockAlumniService.findAllAlumni).toHaveBeenCalledWith(
      'tenant-1',
      expect.objectContaining({ graduationYear: 2024 }),
    );
  });

  // ========== MISSING / FALSY IDENTITY ==========
  // Each tenant-scoped alumni handler refuses with 403 "Tenant context
  // required" before any service or contribution-index read.
  describe('missing or falsy identity is refused before any read or write', () => {
    const ID = '11111111-1111-4111-8111-111111111111';
    const absent = (): RoleScopedRequest => {
      const req: RoleScopedRequest = { user: { sub: '' } };
      Reflect.deleteProperty(req, 'user');
      return req;
    };
    const falsy = (): RoleScopedRequest => ({
      user: { sub: '', tenant_id: '' },
    });
    const handlers: Array<[string, (req: RoleScopedRequest) => unknown]> = [
      [
        'findAllAlumni',
        (r) => controller.findAllAlumni(r, new AlumniListQueryDto()),
      ],
      ['findAlumni', (r) => controller.findAlumni(ID, r)],
      [
        'updateAlumni',
        (r) => controller.updateAlumni(ID, new UpdateAlumniDto(), r),
      ],
      ['deleteAlumni', (r) => controller.deleteAlumni(ID, r)],
      [
        'addContribution',
        (r) =>
          contributions.addContribution(ID, new CreateContributionDto(), r),
      ],
      [
        'findContributions',
        (r) =>
          contributions.findContributions(
            r,
            new AlumniContributionReadQueryDto(),
          ),
      ],
      ['getStats', (r) => contributions.getStats(r)],
    ];
    for (const [name, call] of handlers) {
      for (const [label, req] of [
        ['user absent', absent],
        ['falsy tenant/sub', falsy],
      ] as const) {
        it(`${name} — ${label} → ForbiddenException(Tenant context required)`, async () => {
          let thrown: unknown;
          try {
            await call(req());
          } catch (e) {
            thrown = e;
          }
          expect(thrown).toBeInstanceOf(ForbiddenException);
          expect(thrown instanceof Error ? thrown.message : '').toBe(
            'Tenant context required',
          );
          for (const [fn, mock] of Object.entries(mockAlumniService)) {
            expect([fn, mock.mock.calls.length]).toEqual([fn, 0]);
          }
          expect(
            mockPrisma.alumni_contribution_families.findMany,
          ).not.toHaveBeenCalled();
        });
      }
    }

    it('convertToAlumni is a disabled operation, refused before any write', () => {
      expect(() =>
        controller.convertToAlumni(ID, new ConvertToAlumniDto()),
      ).toThrow('This operation is not available.');
      expect(mockAlumniService.convertToAlumni).not.toHaveBeenCalled();
    });
  });
});

describe('BPB-ALUMNI-OUTCOMES-INTERNATIONAL journey', () => {
  it('BP-BLUEPRINT-0728-AC-001 a suppressed geography projection cannot create chapter membership or claim chapter implementation', async () => {
    const projection = f49ProjectGeography('REGION', null, [
      { region_code: 'KE-30', count: 6 },
    ]);
    expect(projection.total).toBeNull();
    expect(projection.person_markers).toEqual([]);

    const tx = {
      alumni_chapters: {
        create: jest.fn().mockImplementation(({ data }) => ({
          id: 'ch-1',
          approval_ref: null,
          ...data,
        })),
      },
      audit_logs: { create: jest.fn() },
    };
    const prisma = {
      alumni_chapters: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const chapter = await new F49ChaptersService(prisma as never).create(
      F49_CTX,
      {
        organization_id: 'o-1',
        intent_id: 'i-ch',
        name: 'Nairobi chapter',
        region_level: 'REGION',
        region_code: 'KE-30',
        international: false,
        purpose_grant_ref: 'PG-1',
        cohort_grant_ref: 'CG-1',
      },
    );
    expect(chapter).toMatchObject({
      implementation: 'NOT_ACTIVE',
      inferred_members: 0,
      wire_authority: false,
    });
    // The chapter write carries no member list derived from the projection.
    const data = tx.alumni_chapters.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: 't-1',
      organization_id: 'o-1',
      state: 'PENDING_APPROVAL',
    });
    expect(Object.keys(data).some((k) => /member/i.test(k))).toBe(false);
    // Even an approved chapter makes no implementation claim.
    expect(
      f49ChapterImplementationClaim({ state: 'APPROVED', approval_ref: 'A-1' }),
    ).toBe('APPROVED_NO_IMPLEMENTATION_CLAIM');
    expect(
      f49ChapterImplementationClaim({ state: 'APPROVED', approval_ref: null }),
    ).toBe('NOT_ACTIVE');
  });
});

// ===========================================================================
// BPB-ALUMNI-PROFILE-CONSENT D4 journey anchors (FR-002, FR-005, FR-006,
// FR-012, US-50.5). The controller runs over the real AlumniService and
// AlumniRecordsService on the in-memory Prisma double; only guards are absent
// because the handlers are called directly.
// ===========================================================================

function bpbController(db: FakePrisma) {
  return new AlumniController(
    new AlumniService(
      new AlumniRecordsService(db as never),
      {} as AlumniEventsService,
    ),
  );
}

const bpbReq = () =>
  ({
    user: { tenant_id: BPB_TENANT },
    organizationScope: { tenantWide: true, organizationIds: [] },
  }) as any;

const CONTACT_AND_LOCATION_KEYS = [
  'current_email',
  'current_phone',
  'is_contactable',
  'linkedin_url',
  'current_city',
  'current_country',
  'external_profile',
];

describe('BPB-ALUMNI-PROFILE-CONSENT', () => {
  it('journey BP-BLUEPRINT-0685-AC-001 an institution objective alone publishes no contact or location', async () => {
    const { db, deps, staff, read } = await buildConsentWorld();
    const controller = bpbController(db);
    // The institution's alumni objectives: networking, giving, mentoring and
    // events. None of them is a consent source.
    for (const objective of ['networking', 'giving', 'mentoring', 'events']) {
      expect(
        isConsentSource({ kind: 'INSTITUTION_OBJECTIVE', objective }),
      ).toBe(false);
    }

    // The staff read carries no contact or location value, even though the
    // legacy row still holds copies and a true `is_contactable` Boolean.
    expect(db.alumni.rows[0]).toMatchObject({
      is_contactable: true,
      current_email: 'legacy@example.com',
      current_city: 'Kumasi',
    });
    const one = (await controller.findAlumni(BPB_ALUMNUS, bpbReq())) as Record<
      string,
      unknown
    >;
    for (const view of [
      one,
      await read('STAFF'),
      await read('SAME_SCHOOL_ALUMNI'),
    ]) {
      for (const key of CONTACT_AND_LOCATION_KEYS) {
        expect(view).not.toHaveProperty(key);
      }
      expect(
        (view.disclosure as { granted_fields: string[] }).granted_fields,
      ).toEqual([]);
    }
    expect(JSON.stringify(one)).not.toContain('legacy@example.com');
    expect(JSON.stringify(one)).not.toContain('Kumasi');

    // No purpose reads as granted to anyone on the strength of the objective.
    for (const purpose of ALUMNI_GRANT_PURPOSES) {
      for (const audience of ['STAFF', 'SAME_SCHOOL_ALUMNI'] as const) {
        expect(
          await isPurposeAuthorized(deps, staff, purpose, audience, ROW_NOW),
        ).toBe(false);
      }
    }

    // Acting for the objective, staff can neither collect a contact value nor
    // publish location, through the record or through the consent helpers.
    // A contact value needs alumni consent (feature 50); turning
    // contactability on needs community consent (feature 41 US-41.7 / FR-012),
    // which the update path checks first. Each is refused on its own.
    await expect(
      controller.updateAlumni(
        BPB_ALUMNUS,
        { current_email: 'events@example.com' } as any,
        bpbReq(),
      ),
    ).rejects.toMatchObject({ code: 'ALUMNI.CONSENT.REQUIRED' });
    await expect(
      (async () =>
        controller.updateAlumni(
          BPB_ALUMNUS,
          { current_email: 'events@example.com', is_contactable: true } as any,
          bpbReq(),
        ))(),
    ).rejects.toMatchObject({ code: ErrorCode.COMMUNITY_CONSENT_REQUIRED });
    await expect(
      putContactPoint(deps, staff, 'EMAIL', {
        value: 'events@example.com',
        purpose: 'FUNDRAISING',
        intent_id: 'objective-contact',
        expected_version: 0,
      }),
    ).rejects.toMatchObject({ code: 'ALUMNI.CONSENT.REQUIRED' });
    await expect(
      putFieldVisibility(deps, staff, 'CITY', {
        ...ROW_WINDOW,
        purpose: 'DIRECTORY',
        audience: 'SAME_SCHOOL_ALUMNI',
        expected_version: 0,
        intent_id: 'objective-city',
      }),
    ).rejects.toMatchObject({ code: 'ALUMNI.CONSENT.REQUIRED' });
    expect(db.alumni_contact_points.rows).toHaveLength(0);
    expect(db.alumni_field_visibility_grants.rows).toHaveLength(0);
    expect(db.alumni_purpose_grants.rows).toHaveLength(0);
    expect(db.alumni.rows[0].current_email).toBe('legacy@example.com');
  });

  it('journey BP-BLUEPRINT-0687-AC-001 each association keeps its exact award and no single graduation field replaces them', async () => {
    const { db, deps, staff } = await buildConsentWorld();
    const controller = bpbController(db);
    deps.ports.awardFacts.mockImplementation(
      async (_tenant: string, ref: string, version: number) => ({
        award_ref: ref,
        tenant_id: BPB_TENANT,
        organization_id: BPB_SCHOOL,
        student_id: BPB_STUDENT,
        label: `Authority ${ref} v${version}`,
        issued_period: ref === 'award-bsc' ? '2020' : '2024',
        immutable: true,
      }),
    );
    await linkAward(deps, staff, {
      award_ref: 'award-bsc',
      award_version: 1,
      intent_id: 'link-bsc',
    });
    await linkAward(deps, staff, {
      award_ref: 'award-msc',
      award_version: 3,
      intent_id: 'link-msc',
    });

    // Each association projects its own exact award and version.
    const projections = await listAwardProjections(deps, staff);
    expect(
      projections.map((p) => [p.award_ref, p.award_version, p.projection]),
    ).toEqual([
      [
        'award-bsc',
        1,
        {
          award_ref: 'award-bsc',
          label: 'Authority award-bsc v1',
          issued_period: '2020',
        },
      ],
      [
        'award-msc',
        3,
        {
          award_ref: 'award-msc',
          label: 'Authority award-msc v3',
          issued_period: '2024',
        },
      ],
    ]);

    // The record read never offers a single graduation field in their place.
    const one = (await controller.findAlumni(BPB_ALUMNUS, bpbReq())) as Record<
      string,
      unknown
    >;
    expect(one).not.toHaveProperty('graduation_year');
    expect(one).not.toHaveProperty('degree_obtained');
    expect(JSON.stringify(one)).not.toContain('Legacy copy');

    // Nor can a staff edit write one: the DTO admits the keys only so the
    // service answers the typed authority refusal.
    for (const body of [
      { degree_obtained: 'Master of Science' },
      { graduation_year: 2024 },
    ]) {
      const dto = plainToInstance(UpdateAlumniDto, body);
      expect(
        await validate(dto, { whitelist: true, forbidNonWhitelisted: true }),
      ).toEqual([]);
      await expect(
        controller.updateAlumni(BPB_ALUMNUS, dto, bpbReq()),
      ).rejects.toMatchObject({ code: 'ALUMNI.AWARD.AUTHORITY_ONLY' });
    }
    expect(db.alumni.rows[0]).toMatchObject({
      graduation_year: 2024,
      degree_obtained: 'Legacy copy',
    });
    expect(db.alumni_award_links.rows).toHaveLength(2);

    // Without an authority answer an association shows no label at all; the
    // mutable alumni copy is never used as a fallback.
    deps.ports.awardFacts.mockResolvedValue(null);
    const blind = await listAwardProjections(deps, staff);
    expect(
      blind.map((p) => [p.award_ref, p.award_version, p.projection]),
    ).toEqual([
      ['award-bsc', 1, null],
      ['award-msc', 3, null],
    ]);
  });
});

// ---------------------------------------------------------------------------
// Feature 45 Test Coverage Map, D3 contract anchor (BP-BLUEPRINT-0719).
// ---------------------------------------------------------------------------
import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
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
    expect(
      Reflect.getMetadata(PATH_METADATA, AlumniSuccessStoriesController),
    ).toBe('alumni/success-stories');
    expect(
      Reflect.getMetadata(GUARDS_METADATA, AlumniSuccessStoriesController),
    ).toContain(AlumniDmOperationGuard);
    expect(
      Reflect.getMetadata(
        ALUMNI_DM_OPERATION_KEY,
        AlumniSuccessStoriesController.prototype.publish,
      ),
    ).toBe('ALUMNI_STORY_PUBLISH');
    const guard = new AlumniDmOperationGuard(
      new Reflector(),
      DEFAULT_ALUMNI_DM_ENABLED_OPERATIONS,
    );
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
    expect(
      await validate(plainToInstance(AlumniStoryPublishDto, body), strict),
    ).toHaveLength(0);
    for (const extra of [
      { mentorship_consent: true },
      { mentorship_relationship_id: 'rel-1' },
    ]) {
      const errors = await validate(
        plainToInstance(AlumniStoryPublishDto, { ...body, ...extra }),
        strict,
      );
      expect(errors.map((e) => e.property)).toEqual(Object.keys(extra));
    }
    const { expires_at: _e, ...noExpiry } = body;
    expect(
      await validate(plainToInstance(AlumniStoryPublishDto, noExpiry), strict),
    ).not.toHaveLength(0);

    // Mentorship consent alone never authorizes publication.
    const at = new Date('2026-11-10T00:00:00Z');
    expect(
      evaluateStoryPublication(
        {
          claimVerified: false,
          subjectAuthority: false,
          mentorshipConsent: true,
          approvedFields: [],
          requestedFields: ['NAME'],
          audience: 'PUBLIC',
          expiresAt: new Date('2027-01-01T00:00:00Z'),
          withdrawn: false,
        },
        at,
      ),
    ).toEqual({ ok: false, reason: 'CLAIM_NOT_VERIFIED' });
  });
});
