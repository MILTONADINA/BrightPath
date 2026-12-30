import { PrismaService } from '../prisma/prisma.service';
import { AlumniWiresService as F49WiresService } from '../alumni-outcomes/alumni-wires.service';
import { requestDigest as f49RequestDigest } from '../alumni-outcomes/alumni-outcomes-intent.helper';
import { nextSettlementStep as f49NextSettlementStep } from '../alumni-outcomes/alumni-restriction.helper';
import { CTX as F49_CTX } from '../alumni-outcomes/alumni-outcomes.spec-helper';
import {
  ForbiddenException,
  RequestMethod,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AlumniContributionsController } from './alumni-contributions.controller';
import { AlumniService } from './alumni.service';
import { AlumniStatsService } from './alumni-stats.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { METHOD_METADATA } from '@nestjs/common/constants';
import { CreateContributionDto } from './dto/alumni.dto';
import { offerContribution } from './alumni-contribution-model.helper';
import { AlumniContributionReadQueryDto } from './dto/alumni-contribution-read.dto';

describe('AlumniContributionsController', () => {
  let controller: AlumniContributionsController;

  const mockAlumniService = {
    addContribution: jest.fn(),
    findContributions: jest.fn().mockResolvedValue([]),
    getAlumniStats: jest.fn(),
    markContributionAcknowledged: jest.fn().mockResolvedValue({ id: 'don-1' }),
  };
  // Contribution index rows for the feature 44 FR-005 legacy list routes.
  const mockPrisma = {
    alumni_contribution_families: {
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    },
  };
  const mockStatsService = {
    getStatistics: jest.fn().mockResolvedValue({ total: 0 }),
    getDonationStats: jest.fn().mockResolvedValue({ totalDonations: 0 }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AlumniContributionsController],
      providers: [
        { provide: AlumniService, useValue: mockAlumniService },
        { provide: AlumniStatsService, useValue: mockStatsService },
        // Feature 44 FR-005: legacy contribution lists read the index directly.
        { provide: PrismaService, useValue: mockPrisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AlumniContributionsController>(
      AlumniContributionsController,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('routes addContribution as POST and the two reads as GET', () => {
    const proto = AlumniContributionsController.prototype;
    const verb = (handler: object) =>
      Reflect.getMetadata(METHOD_METADATA, handler);
    expect(verb(proto.addContribution)).toBe(RequestMethod.POST);
    expect(verb(proto.findContributions)).toBe(RequestMethod.GET);
    expect(verb(proto.getStats)).toBe(RequestMethod.GET);
  });

  const mockReq = (overrides?: Partial<{ tenant_id: string }>) =>
    ({ user: { tenant_id: 'tenant-1', ...overrides } }) as any;
  const noTenantReq = () => ({ user: { sub: 'u1' } }) as any;
  /** A request whose claim set is absent entirely (malformed runtime input). */
  const noUserReq = (): RoleScopedRequest => {
    const req: RoleScopedRequest = { user: { sub: '' } };
    Reflect.deleteProperty(req, 'user');
    return req;
  };
  const ALUMNUS = '11111111-1111-4111-8111-111111111111';
  /** A caller whose RolesGuard-derived alumni organization scope is present. */
  const scopedReq = (organizationIds: string[] = []) =>
    ({
      user: { tenant_id: 'tenant-1' },
      organizationScope: {
        tenantWide: organizationIds.length === 0,
        organizationIds,
      },
    }) as any;

  describe('markThankYouSent (POST donations/:id/thank-you)', () => {
    it('FR-014 answers RELEASE.OPERATION.DISABLED and acknowledges nothing', () => {
      let thrown: unknown;
      try {
        controller.markThankYouSent('11111111-1111-1111-1111-111111111111');
      } catch (error) {
        thrown = error;
      }
      expect(
        (thrown as { getResponse(): { code: string } }).getResponse().code,
      ).toBe('RELEASE.OPERATION.DISABLED');
      expect(
        mockAlumniService.markContributionAcknowledged,
      ).not.toHaveBeenCalled();
    });
  });

  describe('statistics + donations (portal-shape endpoints)', () => {
    it('getStatistics delegates to the stats service', async () => {
      await controller.getStatistics(mockReq());
      expect(mockStatsService.getStatistics).toHaveBeenCalledWith('tenant-1');
    });

    // Feature 44 FR-005: the deprecated donations list is one page of the
    // contribution index, filtered by the school-local offer period, inside
    // the caller's tenant and school scope; the legacy service is not used.
    it('findDonations maps a school-local period onto the offer instant, scoped to the tenant', async () => {
      await controller.findDonations(scopedReq(), {
        limit: 25,
        alumni_id: ALUMNUS,
        from: '2025-01-01',
        to: '2025-12-31',
      } as AlumniContributionReadQueryDto);
      const args =
        mockPrisma.alumni_contribution_families.findMany.mock.calls[0][0];
      expect(args.where).toMatchObject({
        tenant_id: 'tenant-1',
        alumni_id: ALUMNUS,
        alumni_contribution_instants: {
          some: {
            tenant_id: 'tenant-1',
            // Inclusive `to`: the day after Dec 31 is the exclusive bound, so
            // a Jan-1 gift never matches two consecutive years.
            local_value: { gte: '2025-01-01', lt: '2026-01-01' },
          },
        },
      });
      expect(args.take).toBe(26);
      expect(mockAlumniService.findContributions).not.toHaveBeenCalled();
    });

    it('findDonations applies no period when none is given', async () => {
      const page = await controller.findDonations(scopedReq(), {
        limit: 25,
      } as AlumniContributionReadQueryDto);
      const args =
        mockPrisma.alumni_contribution_families.findMany.mock.calls[0][0];
      expect(args.where).not.toHaveProperty('alumni_contribution_instants');
      expect(args.where.tenant_id).toBe('tenant-1');
      expect(page).toEqual({ items: [], next_cursor: null });
    });

    it('getDonationStats forwards the validated year (FR-006 ledger totals)', async () => {
      await controller.getDonationStats(mockReq(), { year: 2024 });
      expect(mockStatsService.getDonationStats).toHaveBeenCalledWith(
        'tenant-1',
        2024,
      );
    });

    it('getDonationStats omits the year when none is supplied (year? branch false)', async () => {
      await controller.getDonationStats(mockReq(), {});
      expect(mockStatsService.getDonationStats).toHaveBeenCalledWith(
        'tenant-1',
        undefined,
      );
    });

    // missing-tenant refusal on the portal-shape read endpoints.
    it('getStatistics refuses with 403 when the JWT has no tenant_id', async () => {
      await expect(
        (async () => controller.getStatistics(noTenantReq()))(),
      ).rejects.toThrow(ForbiddenException);
      [mockAlumniService, mockStatsService].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });

    it('findDonations refuses with 403 when the JWT has no tenant_id', async () => {
      await expect(
        (async () =>
          controller.findDonations(noTenantReq(), {
            limit: 25,
          } as AlumniContributionReadQueryDto))(),
      ).rejects.toThrow(ForbiddenException);
      [mockAlumniService, mockStatsService].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });

    it('getDonationStats refuses with 403 when the JWT has no tenant_id', async () => {
      await expect(
        (async () =>
          controller.getDonationStats(noTenantReq(), { year: 2024 }))(),
      ).rejects.toThrow(ForbiddenException);
      [mockAlumniService, mockStatsService].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });
  });

  // =========================================================================
  // CONTRIBUTIONS
  // =========================================================================
  describe('addContribution', () => {
    it('FR-004 refuses a legacy contribution with no family reference and writes nothing', () => {
      mockAlumniService.addContribution.mockClear();
      let caught: unknown;
      try {
        controller.addContribution(
          'alumni-1',
          { contribution_type: 'financial', description: 'Gift' },
          mockReq(),
        );
      } catch (error) {
        caught = error;
      }
      expect(caught).toBeInstanceOf(UnprocessableEntityException);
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
      [mockAlumniService, mockStatsService].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });

    it('should throw when req.user has no tenant_id', () => {
      expect(() =>
        controller.addContribution('a1', {} as any, noTenantReq()),
      ).toThrow(ForbiddenException);
      [mockAlumniService, mockStatsService].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });

    it('addContribution with no user at all → 403 before any read', () => {
      expect(() =>
        controller.addContribution(
          'id1',
          new CreateContributionDto(),
          noUserReq(),
        ),
      ).toThrow(ForbiddenException);
      [mockAlumniService, mockStatsService].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });
  });

  describe('findContributions', () => {
    it('should list contributions with filters (FR-005 contribution index)', async () => {
      await controller.findContributions(scopedReq(['school-a']), {
        limit: 10,
        alumni_id: ALUMNUS,
        family: 'finance',
        from: '2024-01-01',
        to: '2024-12-31',
      } as AlumniContributionReadQueryDto);
      const args =
        mockPrisma.alumni_contribution_families.findMany.mock.calls[0][0];
      expect(args.where).toMatchObject({
        tenant_id: 'tenant-1',
        alumni_id: ALUMNUS,
        family: 'finance',
        alumni_contribution_instants: {
          some: { local_value: { gte: '2024-01-01', lt: '2025-01-01' } },
        },
      });
      // A school-scoped caller never reads another school's contributions.
      expect(JSON.stringify(args.where)).toContain('school-a');
      expect(args.take).toBe(11);
      expect(mockAlumniService.findContributions).not.toHaveBeenCalled();
    });

    it('should handle no date filters', async () => {
      await controller.findContributions(scopedReq(), {
        limit: 25,
      } as AlumniContributionReadQueryDto);
      const args =
        mockPrisma.alumni_contribution_families.findMany.mock.calls[0][0];
      expect(args.where).not.toHaveProperty('alumni_contribution_instants');
      expect(args.where).not.toHaveProperty('family');
      expect(args.where.tenant_id).toBe('tenant-1');
    });

    it('refuses a caller with no alumni organization scope before any read', async () => {
      await expect(
        (async () =>
          controller.findContributions(mockReq(), {
            limit: 25,
          } as AlumniContributionReadQueryDto))(),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockPrisma.alumni_contribution_families.findMany,
      ).not.toHaveBeenCalled();
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockAlumniService.findContributions.mockResolvedValue([]);
      await expect(
        (async () =>
          controller.findContributions(noTenantReq(), {
            limit: 25,
          } as AlumniContributionReadQueryDto))(),
      ).rejects.toThrow(ForbiddenException);
      [mockAlumniService, mockStatsService].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });

    it('findContributions with no user at all → 403 before any read', async () => {
      await expect(
        (async () =>
          controller.findContributions(noUserReq(), {
            limit: 25,
          } as AlumniContributionReadQueryDto))(),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockPrisma.alumni_contribution_families.findMany,
      ).not.toHaveBeenCalled();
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

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockAlumniService.getAlumniStats.mockResolvedValue({});
      await expect(
        (async () => controller.getStats(noTenantReq()))(),
      ).rejects.toThrow(ForbiddenException);
      [mockAlumniService, mockStatsService].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });

    it('getStats with no user at all → 403 before any read', async () => {
      await expect(
        (async () => controller.getStats(noUserReq()))(),
      ).rejects.toThrow(ForbiddenException);
      expect(mockAlumniService.getAlumniStats).not.toHaveBeenCalled();
    });
  });
});

// Spec: features/feature-44-alumni-contribution-model.md (BP-BLUEPRINT-0695, 0698).
describe('graph-alumni-contribution-model D3 contract', () => {
  const offerDeps = () => {
    const tx = {
      alumni_contribution_families: {
        create: jest.fn().mockResolvedValue({ id: 'family-9' }),
      },
      alumni_contribution_instants: { create: jest.fn().mockResolvedValue({}) },
    };
    return {
      tx,
      deps: {
        prisma: {
          alumni: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'alumnus-1',
              students: { organization_id: 'org-1' },
            }),
          },
          $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) =>
            cb(tx),
          ),
        } as never,
        audit: { logAwait: jest.fn().mockResolvedValue(undefined) } as never,
        ports: {
          relationshipFacts: async () => ({
            alumnus_id: 'alumnus-1',
            status: 'current' as const,
          }),
          schoolCalendar: async () => ({
            timezone: 'Africa/Nairobi',
            timezone_calendar_version: 'tz-2026a',
          }),
        },
      },
    };
  };
  const ctx = {
    tenantId: 'tenant-1',
    alumniId: 'alumnus-1',
    actorUserId: 'user-1',
    scope: { tenantWide: false, organizationIds: ['org-1'] } as never,
  };
  const offerBody = {
    family: 'in_kind' as const,
    relationship_version_id: '22222222-2222-4222-8222-222222222222',
    in_kind_aggregate_id: '33333333-3333-4333-8333-333333333333',
    intent_id: 'intent-1',
    description: 'Ten laptops',
  };

  it('BP-BLUEPRINT-0695-AC-001 A service or in-kind offer is not settlement or custody', async () => {
    const { deps, tx } = offerDeps();
    const result = await offerContribution(deps, ctx, offerBody);
    expect(result).toMatchObject({
      settled: false,
      custody: false,
      completed: false,
      monetary_amount: null,
    });
    expect(
      tx.alumni_contribution_families.create.mock.calls[0][0].data.state,
    ).toBe('OFFERED');
  });

  it('BP-BLUEPRINT-0698-AC-001 Offer time is never the accepted or completed time', async () => {
    const { deps, tx } = offerDeps();
    await offerContribution(deps, ctx, offerBody);
    const kinds = tx.alumni_contribution_instants.create.mock.calls.map(
      (c) => c[0].data.kind,
    );
    expect(kinds).toEqual(['offer']);
    expect(kinds).not.toContain('acceptance');
    expect(kinds).not.toContain('service_completion');
  });
});

describe('BPB-ALUMNI-OUTCOMES-INTERNATIONAL journey', () => {
  it('BP-BLUEPRINT-0733-AC-001 a lost provider response during contribution or refund retains one exact money operation with an indeterminate state and reconciles the original identity', async () => {
    const body = {
      country_code: 'GB',
      currency: 'GBP',
      account_ref: 'ACC-1',
      amount_minor: '250000',
    };
    // What a transaction would hand the service (the FR-018 prerequisite read).
    const tx = {
      alumni_evidence_publications: {
        findFirst: jest.fn().mockResolvedValue({ submission_id: 's-1' }),
      },
      alumni_wire_prerequisites: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      alumni_wire_attempts: {
        create: jest.fn().mockRejectedValue(new Error('second attempt')),
      },
    };
    const prisma = {
      alumni_wire_attempts: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'w-0',
          intent_id: 'i-0',
          state: 'INDETERMINATE',
          denial_reasons: [],
          reconciliation_ref: 'REC-1',
          request_digest: f49RequestDigest(body),
          currency: 'GBP',
          amount_minor: { toString: () => '250000' },
        }),
      },
      $transaction: jest.fn((work: (client: typeof tx) => unknown) => work(tx)),
    };
    const service = new F49WiresService(prisma as never);
    // The retry after a lost response returns the original operation for reconciliation.
    const first = await service.initiate(F49_CTX, {
      organization_id: 'o-1',
      intent_id: 'i-0',
      ...body,
    });
    const second = await service.initiate(F49_CTX, {
      organization_id: 'o-1',
      intent_id: 'i-0',
      ...body,
    });
    for (const answer of [first, second]) {
      expect(answer).toEqual({
        intent_id: 'i-0',
        state: 'INDETERMINATE',
        denial_reasons: [],
        reconciliation_ref: 'REC-1',
        reconciliation_open: true,
        currency: 'GBP',
        amount_minor: '250000',
      });
    }
    // No second charge: no new attempt, no prerequisite re-evaluation.
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(tx.alumni_wire_prerequisites.findFirst).not.toHaveBeenCalled();
    // A different amount under the same intent is refused, never re-applied.
    await expect(
      service.initiate(F49_CTX, {
        organization_id: 'o-1',
        intent_id: 'i-0',
        ...body,
        amount_minor: '250001',
      }),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    expect(
      f49NextSettlementStep({
        state: 'INDETERMINATE',
        operation_id: 'w-0',
        reconciliation_ref: 'REC-1',
      }),
    ).toBe('RECONCILE_ORIGINAL');
  });
});
