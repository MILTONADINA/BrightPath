import { Test, TestingModule } from '@nestjs/testing';
import { EntitlementsService } from './entitlements.service';
import { EntitlementsQuotaService } from './entitlements-quota.service';
import { EntitlementsPlansService } from './entitlements-plans.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';

describe('EntitlementsService', () => {
  let service: EntitlementsService;

  const mockPrismaService = {
    tenants: {
      findUnique: jest.fn(),
    },
    audit_logs: {
      create: jest.fn(),
    },
    subscriptions: {
      findFirst: jest.fn(),
    },
    tenant_subscription: {
      findUnique: jest.fn(),
    },
    subscription_entitlements: {
      findMany: jest.fn(),
    },
    students: {
      count: jest.fn(),
    },
    staff: {
      count: jest.fn(),
    },
    $executeRaw: jest.fn(),
  };

  const mockSupabaseService = {
    getClient: jest.fn().mockReturnValue({
      from: jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({ data: [], error: null }),
        }),
      }),
    }),
  };

  beforeEach(async () => {
    mockPrismaService.tenants.findUnique.mockResolvedValue({ timezone: 'UTC' });
    mockPrismaService.audit_logs.create.mockResolvedValue({ id: 'audit-1' });
    mockPrismaService.tenant_subscription.findUnique
      .mockReset()
      .mockResolvedValue(null);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EntitlementsService,
        EntitlementsQuotaService,
        EntitlementsPlansService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: SupabaseService, useValue: mockSupabaseService },
        {
          provide: SubscriptionCacheService,
          useValue: { invalidateTenantCache: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<EntitlementsService>(EntitlementsService);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('forwards creation-quota enforcement to the quota service', async () => {
    await expect(
      service.enforceQuotaForCreate('tenant-1', 'sms_messages', 1, null),
    ).resolves.toEqual(
      expect.objectContaining({ allowed: true, unlimited: true }),
    );
  });

  // =========================================================================
  // getTenantEntitlements
  // =========================================================================

  describe('getTenantEntitlements', () => {
    it('derives the exact active-plan entitlements from the applied schema', async () => {
      mockPrismaService.tenant_subscription.findUnique.mockResolvedValue({
        status: 'active',
        current_period_end: new Date(Date.now() + 86_400_000),
        plan_catalog: { features: { finance: true, students: 500 } },
      });

      await expect(service.getTenantEntitlements('tenant-1')).resolves.toEqual([
        { feature_key: 'finance', is_enabled: true, limit_value: null },
        { feature_key: 'students', is_enabled: true, limit_value: 500 },
      ]);
      expect(mockSupabaseService.getClient).not.toHaveBeenCalled();
    });

    it('denies gated features when no subscription can prove a grant', async () => {
      await expect(service.getTenantEntitlements('tenant-1')).resolves.toEqual(
        [],
      );
      expect(mockSupabaseService.getClient).not.toHaveBeenCalled();
    });

    it('denies gated features when the subscription does not grant access', async () => {
      mockPrismaService.tenant_subscription.findUnique.mockResolvedValue({
        status: 'suspended',
        current_period_end: null,
        plan_catalog: { features: { finance: true } },
      });

      await expect(service.getTenantEntitlements('tenant-1')).resolves.toEqual(
        [],
      );
    });

    it('surfaces an applied-source outage instead of fabricating an empty set', async () => {
      mockPrismaService.tenant_subscription.findUnique.mockRejectedValue(
        new Error('subscription source down'),
      );

      await expect(service.getTenantEntitlements('tenant-1')).rejects.toThrow(
        /Entitlements could not be resolved/,
      );
    });
  });

  // =========================================================================
  // checkQuotaAvailable
  // =========================================================================

  describe('checkQuotaAvailable', () => {
    it('uses the applied unlimited policy for an unconfigured non-seat counter', async () => {
      const result = await service.checkQuotaAvailable(
        'tenant-1',
        'sms_messages',
        1,
      );

      expect(result).toEqual({
        allowed: true,
        unlimited: true,
        current: 0,
        period_end: expect.any(String),
      });
      expect(mockSupabaseService.getClient).not.toHaveBeenCalled();
    });

    it('uses the applied tenant cap for students_count', async () => {
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        max_students: 100,
      });
      mockPrismaService.students.count.mockResolvedValue(80);

      const result = await service.checkQuotaAvailable(
        'tenant-1',
        'students_count',
        1,
      );

      expect(result.allowed).toBe(true);
      expect(result.current).toBe(80);
      expect(result.limit).toBe(100);
      expect(result.available).toBe(20);
      expect(result.unlimited).toBe(false);
    });

    it('denies quota when the applied student limit is exceeded', async () => {
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        max_students: 100,
      });
      mockPrismaService.students.count.mockResolvedValue(100);

      const result = await service.checkQuotaAvailable(
        'tenant-1',
        'students_count',
        1,
      );

      expect(result.allowed).toBe(false);
      expect(result.reason).toBe('Student limit reached');
      expect(result.available).toBe(0);
      expect(result.percentUsed).toBe(100);
    });

    it('defaults a seat increment to 1', async () => {
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        max_students: 0,
      });
      mockPrismaService.students.count.mockResolvedValue(0);

      await expect(
        service.checkQuotaAvailable('tenant-1', 'students_count'),
      ).resolves.toMatchObject({ allowed: false, limit: 0, current: 0 });
    });

    it('does not invent a cap for an unconfigured counter', async () => {
      const result = await service.checkQuotaAvailable(
        'tenant-1',
        'unbounded_counter',
        1,
      );

      expect(result.current).toBe(0);
      expect(result.allowed).toBe(true);
      expect(mockPrismaService.students.count).not.toHaveBeenCalled();
      expect(mockSupabaseService.getClient).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // incrementUsage
  // =========================================================================

  describe('incrementUsage', () => {
    beforeEach(() => mockPrismaService.$executeRaw.mockReset());

    it('does ONE atomic upsert (no read-then-write race) and resolves', async () => {
      // R69-01: the old select-then-update lost concurrent increments; this is
      // now a single race-free ON CONFLICT statement.
      mockPrismaService.$executeRaw.mockResolvedValue(1);

      await expect(
        service.incrementUsage('tenant-1', 'students_count', 2),
      ).resolves.toBeUndefined();

      expect(mockPrismaService.$executeRaw).toHaveBeenCalledTimes(1);
      const sql = mockPrismaService.$executeRaw.mock.calls[0][0].join(' ');
      expect(sql).toMatch(/INSERT INTO usage_counters/i);
      expect(sql).toMatch(
        /ON CONFLICT \(tenant_id, counter_key, period_start\)/i,
      );
      expect(sql).toMatch(/count_value = usage_counters\.count_value \+/i);
    });

    it('defaults the increment to 1 and binds tenant/counter/amount params', async () => {
      mockPrismaService.$executeRaw.mockResolvedValue(1);

      await service.incrementUsage('tenant-1', 'students_count');

      const params = mockPrismaService.$executeRaw.mock.calls[0].slice(1);
      expect(params[0]).toBe('tenant-1'); // tenant_id
      expect(params[1]).toBe('max_students'); // canonical counter_key
      expect(params[2]).toBe(1); // count_value / increment default
    });

    it('swallows a DB error (best-effort metering must not 500 the operation)', async () => {
      mockPrismaService.$executeRaw.mockRejectedValue(new Error('db down'));

      // Usage metering is best-effort — a counter write failure is logged and
      // swallowed, never propagated to fail the user's actual request.
      await expect(
        service.incrementUsage('tenant-1', 'students_count'),
      ).resolves.toBeUndefined();
    });

    it('required metering propagates a lost counter write', async () => {
      mockPrismaService.$executeRaw.mockRejectedValue(new Error('db down'));
      await expect(
        service.incrementUsageRequired('tenant-1', 'max_students', 1),
      ).rejects.toThrow('db down');
    });

    it('required metering succeeds after one durable counter write', async () => {
      mockPrismaService.$executeRaw.mockResolvedValue(1);

      await expect(
        service.incrementUsageRequired('tenant-1', 'max_staff', 1),
      ).resolves.toBeUndefined();
      expect(mockPrismaService.$executeRaw).toHaveBeenCalledTimes(1);
    });

    it('writes the Nairobi-local September bucket during the UTC August tail', async () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-08-31T22:30:00.000Z'));
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      mockPrismaService.$executeRaw.mockResolvedValue(1);

      await service.incrementUsageRequired('tenant-1', 'max_students', 1);

      const params = mockPrismaService.$executeRaw.mock.calls[0].slice(1);
      expect(params).toContain('2026-08-31T21:00:00.000Z');
      expect(params).toContain('2026-09-30T21:00:00.000Z');
    });
  });

  // =========================================================================
  // getCurrentUsage
  // =========================================================================

  describe('getCurrentUsage', () => {
    it('should return current count value', async () => {
      const chainedClient = {
        from: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                gte: jest.fn().mockReturnValue({
                  lte: jest.fn().mockReturnValue({
                    maybeSingle: jest.fn().mockResolvedValue({
                      data: { count_value: 42 },
                      error: null,
                    }),
                  }),
                }),
              }),
            }),
          }),
        }),
      };
      mockSupabaseService.getClient.mockReturnValue(chainedClient);

      const result = await service.getCurrentUsage(
        'tenant-1',
        'students_count',
      );
      expect(result).toBe(42);
    });

    it('should surface an error instead of returning measured zero', async () => {
      const chainedClient = {
        from: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                gte: jest.fn().mockReturnValue({
                  lte: jest.fn().mockReturnValue({
                    maybeSingle: jest.fn().mockResolvedValue({
                      data: null,
                      error: { message: 'query failed' },
                    }),
                  }),
                }),
              }),
            }),
          }),
        }),
      };
      mockSupabaseService.getClient.mockReturnValue(chainedClient);

      await expect(
        service.getCurrentUsage('tenant-1', 'students_count'),
      ).rejects.toThrow('Quota usage is temporarily unavailable');
    });

    it('should return 0 when no counter exists', async () => {
      const chainedClient = {
        from: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              eq: jest.fn().mockReturnValue({
                gte: jest.fn().mockReturnValue({
                  lte: jest.fn().mockReturnValue({
                    maybeSingle: jest.fn().mockResolvedValue({
                      data: null,
                      error: null,
                    }),
                  }),
                }),
              }),
            }),
          }),
        }),
      };
      mockSupabaseService.getClient.mockReturnValue(chainedClient);

      const result = await service.getCurrentUsage(
        'tenant-1',
        'students_count',
      );
      expect(result).toBe(0);
    });

    it('reads the Nairobi-local September bucket during the UTC August tail', async () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-08-31T22:30:00.000Z'));
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      const maybeSingle = jest
        .fn()
        .mockResolvedValue({ data: { count_value: 7 }, error: null });
      const lte = jest.fn().mockReturnValue({ maybeSingle });
      const gte = jest.fn().mockReturnValue({ lte });
      const secondEq = jest.fn().mockReturnValue({ gte });
      const firstEq = jest.fn().mockReturnValue({ eq: secondEq });
      mockSupabaseService.getClient.mockReturnValue({
        from: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({ eq: firstEq }),
        }),
      });

      await expect(
        service.getCurrentUsage('tenant-1', 'max_students'),
      ).resolves.toBe(7);
      expect(gte).toHaveBeenCalledWith(
        'period_start',
        '2026-08-31T21:00:00.000Z',
      );
      expect(lte).toHaveBeenCalledWith(
        'period_end',
        '2026-09-30T21:00:00.000Z',
      );
    });
  });

  // =========================================================================
  // logEntitlementDenial
  // =========================================================================

  describe('logEntitlementDenial', () => {
    it('should insert denial record', async () => {
      await service.logEntitlementDenial(
        'tenant-1',
        'user-1',
        'student_management',
        'Quota exceeded',
        'create_student',
        { attempted: 101 },
      );

      expect(mockPrismaService.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          user_id: 'user-1',
          action: 'entitlement_denied',
          resource_type: 'entitlement',
          status: 'denied',
          changes: expect.objectContaining({
            feature_key: 'student_management',
            denial_reason: 'Quota exceeded',
            requested_action: 'create_student',
            metadata: { attempted: 101 },
          }),
        }),
      });
    });

    it('should default metadata to empty object', async () => {
      await service.logEntitlementDenial(
        'tenant-1',
        null,
        'finance',
        'Not allowed',
      );

      expect(mockPrismaService.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          user_id: null,
          changes: expect.objectContaining({ metadata: {} }),
        }),
      });
    });
  });

  // =========================================================================
  // Plan & Subscription methods
  // =========================================================================

  describe('getActivePlans', () => {
    it('should return active plans ordered by price', async () => {
      const plans = [
        {
          id: 'plan-1',
          name: 'Starter',
          monthly_price_cents: 0,
          is_active: true,
        },
        {
          id: 'plan-2',
          name: 'Pro',
          monthly_price_cents: 5000,
          is_active: true,
        },
      ];
      mockPrismaService.plan_catalog = {
        findMany: jest.fn().mockResolvedValue(plans),
      };

      const result = await service.getActivePlans();

      expect(result).toEqual(plans);
      expect(mockPrismaService.plan_catalog.findMany).toHaveBeenCalledWith({
        where: { is_active: true },
        orderBy: { monthly_price_cents: 'asc' },
        take: 100,
      });
    });
  });

  describe('getPlanFeatures', () => {
    it('derives features from plan_catalog.features keyed by plan_catalog.id', async () => {
      mockPrismaService.plan_catalog = {
        findUnique: jest.fn().mockResolvedValue({
          id: 'plan-1',
          features: { sms: true, storage_gb: 50, reports: false },
          created_at: null,
          updated_at: null,
        }),
      };

      const result = await service.getPlanFeatures('plan-1');

      expect(mockPrismaService.plan_catalog.findUnique).toHaveBeenCalledWith({
        where: { id: 'plan-1' },
      });
      expect(result).toEqual([
        expect.objectContaining({
          plan_id: 'plan-1',
          feature_key: 'sms',
          is_enabled: true,
          limit_value: null,
        }),
        expect.objectContaining({
          plan_id: 'plan-1',
          feature_key: 'storage_gb',
          is_enabled: true,
          limit_value: 50,
        }),
        expect.objectContaining({
          plan_id: 'plan-1',
          feature_key: 'reports',
          is_enabled: false,
          limit_value: null,
        }),
      ]);
    });

    it('returns [] when the plan is missing or features is not an object', async () => {
      mockPrismaService.plan_catalog = {
        findUnique: jest.fn().mockResolvedValue(null),
      };
      expect(await service.getPlanFeatures('missing')).toEqual([]);

      mockPrismaService.plan_catalog.findUnique = jest
        .fn()
        .mockResolvedValue({ id: 'p', features: [] });
      expect(await service.getPlanFeatures('p')).toEqual([]);
    });
  });

  describe('getTenantSubscription', () => {
    it('should return tenant subscription with plan catalog', async () => {
      const sub = {
        tenant_id: 'tenant-1',
        plan_id: 'plan-1',
        plan_catalog: { name: 'Starter' },
      };
      mockPrismaService.tenant_subscription = {
        findUnique: jest.fn().mockResolvedValue(sub),
      };

      const result = await service.getTenantSubscription('tenant-1');

      expect(result).toEqual(sub);
      expect(
        mockPrismaService.tenant_subscription.findUnique,
      ).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1' },
        include: { plan_catalog: true },
      });
    });
  });

  describe('subscribeToPlan', () => {
    // Feature 36 FR-009/FR-012: a client plan request alone never activates a
    // plan, a free plan or a trial; it is refused before any ledger access.
    it.each([
      ['a paid plan with a trial', 'plan-1', true],
      ['a paid plan without a trial', 'plan-1', false],
      ['a zero-cost plan', 'starter-plan', true],
    ])(
      'refuses %s with SAAS.OFFER.UNAVAILABLE and writes nothing',
      async (_label, planId, startTrial) => {
        mockPrismaService.plan_catalog = { findUnique: jest.fn() };
        mockPrismaService.tenant_subscription = {
          ...mockPrismaService.tenant_subscription,
          findUnique: jest.fn(),
          create: jest.fn(),
        };

        await expect(
          service.subscribeToPlan('tenant-1', planId, startTrial),
        ).rejects.toMatchObject({ code: 'SAAS.OFFER.UNAVAILABLE' });
        expect(
          mockPrismaService.plan_catalog.findUnique,
        ).not.toHaveBeenCalled();
        expect(
          mockPrismaService.tenant_subscription.create,
        ).not.toHaveBeenCalled();
      },
    );
  });

  describe('cancelSubscription', () => {
    it('should set cancel_at_period_end and cancelled_at', async () => {
      mockPrismaService.tenant_subscription = {
        ...mockPrismaService.tenant_subscription,
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      };

      await service.cancelSubscription('tenant-1');

      expect(
        mockPrismaService.tenant_subscription.updateMany,
      ).toHaveBeenCalledWith({
        // The status predicate is part of the write: a platform-imposed
        // suspended/expired row must not be rewritten into access-granting
        // 'cancelled' (see subscription-cancel.helper.spec.ts).
        where: {
          tenant_id: 'tenant-1',
          status: { in: ['active', 'trial', 'trialing', 'past_due'] },
        },
        data: expect.objectContaining({
          cancel_at_period_end: true,
        }),
      });
    });

    it('should throw NotFoundException when no subscription row exists', async () => {
      mockPrismaService.tenant_subscription = {
        ...mockPrismaService.tenant_subscription,
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        // Nothing matched AND no row exists at all → 404 (a row that exists in
        // a non-cancellable status is a 409 instead).
        findUnique: jest.fn().mockResolvedValue(null),
      };

      await expect(service.cancelSubscription('tenant-no-sub')).rejects.toThrow(
        'No active subscription to cancel',
      );
    });
  });

  describe('restored missing-argument declarations characterize internal calls, not HTTP admission', () => {
    it('getTenantEntitlements queries its exact subscription selector and returns no grants', async () => {
      await expect(
        Reflect.apply(service.getTenantEntitlements, service, []),
      ).resolves.toEqual([]);
      expect(
        mockPrismaService.tenant_subscription.findUnique,
      ).toHaveBeenCalledWith({
        where: { tenant_id: undefined },
        select: {
          plan_id: true,
          status: true,
          updated_at: true,
          current_period_end: true,
          plan_catalog: { select: { features: true, updated_at: true } },
        },
      });
    });

    it('incrementUsage binds the absent tenant and counter instead of inventing them', async () => {
      jest.useFakeTimers();
      jest.setSystemTime(new Date('2026-09-15T12:00:00.000Z'));
      mockPrismaService.$executeRaw.mockResolvedValue(1);
      await expect(
        Reflect.apply(service.incrementUsage, service, []),
      ).resolves.toBeUndefined();
      expect(mockPrismaService.$executeRaw).toHaveBeenCalledTimes(1);
      expect(mockPrismaService.$executeRaw.mock.calls[0].slice(1)).toEqual([
        undefined,
        undefined,
        1,
        1,
        '2026-09-01T00:00:00.000Z',
        '2026-10-01T00:00:00.000Z',
        1,
        1,
      ]);
    });

    it('getCurrentUsage preserves absent predicates and returns the exact mocked count', async () => {
      const eq = jest.fn().mockReturnThis();
      const chain = {
        select: jest.fn().mockReturnThis(),
        eq,
        gte: jest.fn().mockReturnThis(),
        lte: jest.fn().mockReturnThis(),
        maybeSingle: jest
          .fn()
          .mockResolvedValue({ data: { count_value: 7 }, error: null }),
      };
      mockSupabaseService.getClient.mockReturnValue({
        from: jest.fn().mockReturnValue(chain),
      });
      await expect(
        Reflect.apply(service.getCurrentUsage, service, []),
      ).resolves.toBe(7);
      expect(eq.mock.calls).toEqual([
        ['tenant_id', undefined],
        ['counter_key', undefined],
      ]);
    });

    it('logEntitlementDenial preserves absent input in the exact audit record', async () => {
      await expect(
        Reflect.apply(service.logEntitlementDenial, service, []),
      ).resolves.toBeUndefined();
      expect(mockPrismaService.audit_logs.create).toHaveBeenCalledWith({
        data: {
          tenant_id: undefined,
          user_id: undefined,
          action: 'entitlement_denied',
          resource_type: 'entitlement',
          resource_id: null,
          status: 'denied',
          changes: {
            feature_key: undefined,
            denial_reason: undefined,
            requested_action: null,
            metadata: {},
          },
        },
      });
    });

    it('subscribeToPlan refuses missing arguments with the registered offer code and no database call', async () => {
      await expect(
        Reflect.apply(service.subscribeToPlan, service, []),
      ).rejects.toMatchObject({ code: 'SAAS.OFFER.UNAVAILABLE' });
      expect(
        mockPrismaService.tenant_subscription.findUnique,
      ).not.toHaveBeenCalled();
      expect(mockPrismaService.$executeRaw).not.toHaveBeenCalled();
    });
  });

  // Retargets the former try/catch "null count_value" blocks, which called
  // methods the facade no longer has (checkCounter, checkQuota, ...): the
  // students_count cap and the atomic upsert are proven above
  // ('uses the applied tenant cap for students_count', 'does ONE atomic
  // upsert'); a counter ROW whose count_value is null reads as 0.
  it('getCurrentUsage reads an existing counter row with null count_value as 0', async () => {
    const maybeSingle = jest
      .fn()
      .mockResolvedValue({ data: { count_value: null }, error: null });
    const lte = jest.fn().mockReturnValue({ maybeSingle });
    const gte = jest.fn().mockReturnValue({ lte });
    const eqCounter = jest.fn().mockReturnValue({ gte });
    const eqTenant = jest.fn().mockReturnValue({ eq: eqCounter });
    const select = jest.fn().mockReturnValue({ eq: eqTenant });
    const from = jest.fn().mockReturnValue({ select });
    mockSupabaseService.getClient.mockReturnValue({ from });

    await expect(
      service.getCurrentUsage('tenant-1', 'max_students'),
    ).resolves.toBe(0);
    expect(from).toHaveBeenCalledWith('usage_counters');
    expect(select).toHaveBeenCalledWith('count_value');
    expect(eqTenant).toHaveBeenCalledWith('tenant_id', 'tenant-1');
    expect(eqCounter).toHaveBeenCalledWith('counter_key', 'max_students');
  });
});
