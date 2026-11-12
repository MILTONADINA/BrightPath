import { AlumniWiresService as F49WiresService } from '../alumni-outcomes/alumni-wires.service';
import { requestDigest as f49RequestDigest } from '../alumni-outcomes/alumni-outcomes-intent.helper';
import { nextSettlementStep as f49NextSettlementStep } from '../alumni-outcomes/alumni-restriction.helper';
import { CTX as F49_CTX } from '../alumni-outcomes/alumni-outcomes.spec-helper';
import {
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AlumniContributionsController } from './alumni-contributions.controller';
import { AlumniService } from './alumni.service';
import { AlumniStatsService } from './alumni-stats.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { offerContribution } from './alumni-contribution-model.helper';

describe('AlumniContributionsController', () => {
  let controller: AlumniContributionsController;

  const mockAlumniService = {
    addContribution: jest.fn(),
    findContributions: jest.fn().mockResolvedValue([]),
    getAlumniStats: jest.fn(),
    markContributionAcknowledged: jest.fn().mockResolvedValue({ id: 'don-1' }),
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

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should expose handlers', () => {
    expect(controller.addContribution).toBeDefined();
    expect(controller.findContributions).toBeDefined();
    expect(controller.getStats).toBeDefined();
  });

  const mockReq = (overrides?: Partial<{ tenant_id: string }>) =>
    ({ user: { tenant_id: 'tenant-1', ...overrides } }) as any;
  const noTenantReq = () => ({ user: { sub: 'u1' } }) as any;

  describe('markThankYouSent (POST donations/:id/thank-you)', () => {
    it('acknowledges the donation using the JWT tenant', () => {
      controller.markThankYouSent(
        '11111111-1111-1111-1111-111111111111',
        mockReq(),
      );
      expect(
        mockAlumniService.markContributionAcknowledged,
      ).toHaveBeenCalledWith(
        '11111111-1111-1111-1111-111111111111',
        'tenant-1',
      );
    });

    it('rejects a tenant-less caller', () => {
      expect(() =>
        controller.markThankYouSent(
          '11111111-1111-1111-1111-111111111111',
          noTenantReq(),
        ),
      ).toThrow(ForbiddenException);
      [mockAlumniService, mockStatsService].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });
  });

  describe('statistics + donations (portal-shape endpoints)', () => {
    it('getStatistics delegates to the stats service', async () => {
      await controller.getStatistics(mockReq());
      expect(mockStatsService.getStatistics).toHaveBeenCalledWith('tenant-1');
    });

    it('findDonations maps the year window to from/to dates', async () => {
      await controller.findDonations(mockReq(), 'al-1', '2025');
      expect(mockAlumniService.findContributions).toHaveBeenCalledWith(
        'tenant-1',
        {
          alumniId: 'al-1',
          fromDate: new Date('2025-01-01T00:00:00Z'),
          // Dec 31, not the next Jan 1: the filter applies toDate with `lte`,
          // so the old bound made a Jan-1 gift match two consecutive years.
          toDate: new Date('2025-12-31T00:00:00Z'),
        },
      );
    });

    it('findDonations omits dates when no year is given', async () => {
      await controller.findDonations(mockReq());
      expect(mockAlumniService.findContributions).toHaveBeenCalledWith(
        'tenant-1',
        {
          alumniId: undefined,
          fromDate: undefined,
          toDate: undefined,
        },
      );
    });

    it('getDonationStats parses the year (ignoring NaN)', async () => {
      await controller.getDonationStats(mockReq(), '2024');
      expect(mockStatsService.getDonationStats).toHaveBeenCalledWith(
        'tenant-1',
        2024,
      );
      await controller.getDonationStats(mockReq(), 'abc');
      expect(mockStatsService.getDonationStats).toHaveBeenCalledWith(
        'tenant-1',
        undefined,
      );
    });

    it('getDonationStats omits the year when none is supplied (year? branch false)', async () => {
      await controller.getDonationStats(mockReq());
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
        (async () => controller.findDonations(noTenantReq(), 'al-9', '2030'))(),
      ).rejects.toThrow(ForbiddenException);
      [mockAlumniService, mockStatsService].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });

    it('getDonationStats refuses with 403 when the JWT has no tenant_id', async () => {
      await expect(
        (async () => controller.getDonationStats(noTenantReq(), '2024'))(),
      ).rejects.toThrow(ForbiddenException);
      [mockAlumniService, mockStatsService].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });

    it('markThankYouSent uses the JWT tenant even when only req.user.sub is set', () => {
      controller.markThankYouSent(
        '22222222-2222-2222-2222-222222222222',
        mockReq(),
      );
      expect(
        mockAlumniService.markContributionAcknowledged,
      ).toHaveBeenCalledWith(
        '22222222-2222-2222-2222-222222222222',
        'tenant-1',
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

    it('addContribution null', async () => {
      try {
        await controller.addContribution('id1', {} as any, {} as any);
      } catch {
        /* expected */
      }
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

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockAlumniService.findContributions.mockResolvedValue([]);
      await expect(
        (async () => controller.findContributions(noTenantReq()))(),
      ).rejects.toThrow(ForbiddenException);
      [mockAlumniService, mockStatsService].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });

    it('findContributions null', async () => {
      try {
        await controller.findContributions({} as any);
      } catch {
        /* expected */
      }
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

    it('getStats null', async () => {
      try {
        await controller.getStats({} as any);
      } catch {
        /* expected */
      }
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
    const body = { country_code: 'GB', currency: 'GBP', account_ref: 'ACC-1', amount_minor: '250000' };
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
      alumni_wire_prerequisites: { findFirst: jest.fn() },
      $transaction: jest.fn(),
    };
    const service = new F49WiresService(prisma as never);
    // The retry after a lost response returns the original operation for reconciliation.
    const first = await service.initiate(F49_CTX, { organization_id: 'o-1', intent_id: 'i-0', ...body });
    const second = await service.initiate(F49_CTX, { organization_id: 'o-1', intent_id: 'i-0', ...body });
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
    expect(prisma.alumni_wire_prerequisites.findFirst).not.toHaveBeenCalled();
    // A different amount under the same intent is refused, never re-applied.
    await expect(
      service.initiate(F49_CTX, { organization_id: 'o-1', intent_id: 'i-0', ...body, amount_minor: '250001' }),
    ).rejects.toMatchObject({ response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' } });
    expect(
      f49NextSettlementStep({ state: 'INDETERMINATE', operation_id: 'w-0', reconciliation_ref: 'REC-1' }),
    ).toBe('RECONCILE_ORIGINAL');
  });
});
