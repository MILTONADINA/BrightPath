import { Test, TestingModule } from '@nestjs/testing';
import { AuthCalendarBillingService } from './auth-calendar-billing.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AuthCalendarBillingService', () => {
  let service: AuthCalendarBillingService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    tenants: { findUnique: jest.Mock };
    country_presets: { findUnique: jest.Mock };
    plan_instances: { findFirst: jest.Mock };
    plan_definitions: { findUnique: jest.Mock };
    plan_catalog: { findUnique: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      tenants: { findUnique: jest.fn() },
      country_presets: { findUnique: jest.fn() },
      plan_instances: { findFirst: jest.fn() },
      plan_definitions: { findUnique: jest.fn() },
      plan_catalog: { findUnique: jest.fn() },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthCalendarBillingService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(AuthCalendarBillingService);
    prisma.country_presets.findUnique.mockResolvedValue({
      academic_year_start: 1,
    });
  });

  afterEach(() => jest.clearAllMocks());

  describe('getTenantId', () => {
    it('returns the tenant id from the profile', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
      expect(await service.getTenantId('u-1')).toBe('t-1');
      expect(prisma.profiles.findUnique).toHaveBeenCalledWith({
        where: { id: 'u-1' },
        select: { tenant_id: true },
      });
    });

    it('returns null when the profile is missing', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      expect(await service.getTenantId('u-1')).toBeNull();
    });

    it('returns null when the profile has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      expect(await service.getTenantId('u-1')).toBeNull();
    });
  });

  describe('getPlanTier', () => {
    it('returns the tier name from the plan', async () => {
      prisma.plan_catalog.findUnique.mockResolvedValue({
        name: 'professional',
      });
      expect(await service.getPlanTier('p-1')).toEqual({
        tier_name: 'professional',
      });
      expect(prisma.plan_catalog.findUnique).toHaveBeenCalledWith({
        where: { id: 'p-1' },
        select: { name: true },
      });
    });

    it('returns null for an unknown plan', async () => {
      prisma.plan_catalog.findUnique.mockResolvedValue(null);
      expect(await service.getPlanTier('nope')).toBeNull();
    });
  });

  describe('getCalendarSettings', () => {
    const baseTenant = {
      id: 't-1',
      country_code: 'KE',
      settings: null,
      created_at: new Date('2026-01-01T00:00:00Z'),
      updated_at: new Date('2026-01-02T00:00:00Z'),
    };

    it('returns null when no tenant id is supplied', async () => {
      expect(await service.getCalendarSettings(null)).toBeNull();
      expect(prisma.tenants.findUnique).not.toHaveBeenCalled();
    });

    it('returns null when the tenant is not found', async () => {
      prisma.tenants.findUnique.mockResolvedValue(null);
      expect(await service.getCalendarSettings('t-1')).toBeNull();
    });

    it('returns defaults when settings has no calendar overrides', async () => {
      prisma.tenants.findUnique.mockResolvedValue(baseTenant);
      const result = await service.getCalendarSettings('t-1');
      expect(result).toEqual({
        id: 't-1',
        tenant_id: 't-1',
        country_code: 'KE',
        weekend_days: [0, 6],
        work_week_start: 1,
        academic_year_start_month: 1,
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-02T00:00:00.000Z',
      });
    });

    it('uses the canonical country preset when no tenant override exists', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        ...baseTenant,
        country_code: 'UG',
      });
      prisma.country_presets.findUnique.mockResolvedValue({
        academic_year_start: 2,
      });

      const result = await service.getCalendarSettings('t-1');

      expect(result?.academic_year_start_month).toBe(2);
      expect(prisma.country_presets.findUnique).toHaveBeenCalledWith({
        where: { id: 'UG' },
        select: { academic_year_start: true },
      });
    });

    it('falls back globally only when the country has no preset', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        ...baseTenant,
        country_code: 'ZZ',
      });
      prisma.country_presets.findUnique.mockResolvedValue(null);
      expect(
        (await service.getCalendarSettings('t-1'))?.academic_year_start_month,
      ).toBe(1);
    });

    it('applies calendar overrides from tenants.settings', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        ...baseTenant,
        settings: {
          calendar: {
            weekend_days: [5, 6],
            work_week_start: 0,
            academic_year_start_month: 9,
          },
        },
      });
      const result = await service.getCalendarSettings('t-1');
      expect(result?.weekend_days).toEqual([5, 6]);
      expect(result?.work_week_start).toBe(0);
      expect(result?.academic_year_start_month).toBe(9);
      expect(prisma.country_presets.findUnique).not.toHaveBeenCalled();
    });

    it('ignores a non-object settings blob', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        ...baseTenant,
        settings: 'not-an-object',
      });
      const result = await service.getCalendarSettings('t-1');
      expect(result?.weekend_days).toEqual([0, 6]);
    });

    it('ignores a non-object calendar override', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        ...baseTenant,
        settings: { calendar: 'nope' },
      });
      const result = await service.getCalendarSettings('t-1');
      expect(result?.work_week_start).toBe(1);
    });

    it('ignores malformed override field types', async () => {
      prisma.tenants.findUnique.mockResolvedValue({
        ...baseTenant,
        settings: {
          calendar: {
            weekend_days: 'x',
            work_week_start: 'y',
            academic_year_start_month: 'z',
          },
        },
      });
      const result = await service.getCalendarSettings('t-1');
      expect(result?.weekend_days).toEqual([0, 6]);
      expect(result?.work_week_start).toBe(1);
      expect(result?.academic_year_start_month).toBe(1);
    });
  });

  describe('getActivePlanInstance', () => {
    const instance = {
      id: 'pi-1',
      tenant_id: 't-1',
      plan_definition_id: 'pd-1',
      status: 'active',
      billing_cycle: 'monthly',
      started_at: new Date('2026-01-01T00:00:00Z'),
      created_at: new Date('2026-01-01T00:00:00Z'),
      next_billing_date: new Date('2026-02-01T00:00:00Z'),
      expires_at: new Date('2026-12-31T00:00:00Z'),
    };

    it('returns null when no tenant id is supplied', async () => {
      expect(await service.getActivePlanInstance(null)).toBeNull();
      expect(prisma.plan_instances.findFirst).not.toHaveBeenCalled();
    });

    it('returns null when there is no active instance', async () => {
      prisma.plan_instances.findFirst.mockResolvedValue(null);
      expect(await service.getActivePlanInstance('t-1')).toBeNull();
    });

    it('maps an instance with its plan definition', async () => {
      prisma.plan_instances.findFirst.mockResolvedValue(instance);
      prisma.plan_definitions.findUnique.mockResolvedValue({
        name: 'Pro',
        monthly_price: '49.99',
        yearly_price: '499.00',
      });
      prisma.tenants.findUnique.mockResolvedValue({ currency: 'NGN' });
      const result = await service.getActivePlanInstance('t-1');
      expect(result).toEqual({
        id: 'pi-1',
        tenant_id: 't-1',
        status: 'active',
        cadence: 'monthly',
        monthly_price: '49.99',
        annual_price: '499.00',
        start_date: '2026-01-01',
        end_date: '2026-02-01',
        expires_at: '2026-12-31T00:00:00.000Z',
        template: { name: 'Pro' },
        currency: 'NGN',
      });
    });

    /**
     * `plan_definitions` has monthly_price/yearly_price and NO currency column,
     * so this payload carried no unit and the portal's plan card supplied a
     * "KES" literal — for all 54 markets. The unit is the TENANT's.
     */
    it('carries the tenant billing currency, not a KES literal', async () => {
      prisma.plan_instances.findFirst.mockResolvedValue(instance);
      prisma.plan_definitions.findUnique.mockResolvedValue({
        name: 'Pro',
        monthly_price: '49.99',
        yearly_price: '499.00',
      });
      prisma.tenants.findUnique.mockResolvedValue({ currency: 'UGX' });
      const result = await service.getActivePlanInstance('t-1');
      expect(result?.currency).toBe('UGX');
      expect(prisma.tenants.findUnique.mock.calls.at(-1)?.[0]).toMatchObject({
        where: { id: 't-1' },
        select: { currency: true },
      });
    });

    it('falls back to KES only for a legacy NULL tenant currency', async () => {
      prisma.plan_instances.findFirst.mockResolvedValue(instance);
      prisma.plan_definitions.findUnique.mockResolvedValue({
        name: 'Pro',
        monthly_price: '49.99',
        yearly_price: '499.00',
      });
      prisma.tenants.findUnique.mockResolvedValue({ currency: null });
      expect((await service.getActivePlanInstance('t-1'))?.currency).toBe(
        'KES',
      );
    });

    it('handles an instance with no plan definition id', async () => {
      prisma.plan_instances.findFirst.mockResolvedValue({
        ...instance,
        plan_definition_id: null,
        status: null,
        billing_cycle: null,
        next_billing_date: null,
        expires_at: null,
      });
      const result = await service.getActivePlanInstance('t-1');
      expect(prisma.plan_definitions.findUnique).not.toHaveBeenCalled();
      expect(result?.monthly_price).toBe('0.00');
      expect(result?.annual_price).toBeUndefined();
      expect(result?.status).toBe('active');
      expect(result?.cadence).toBe('monthly');
      expect(result?.end_date).toBeUndefined();
      expect(result?.template).toBeUndefined();
    });

    it('handles a missing definition row', async () => {
      prisma.plan_instances.findFirst.mockResolvedValue(instance);
      prisma.plan_definitions.findUnique.mockResolvedValue(null);
      const result = await service.getActivePlanInstance('t-1');
      expect(result?.monthly_price).toBe('0.00');
      expect(result?.template).toBeUndefined();
    });

    it('falls back to created_at / now when started_at is absent', async () => {
      prisma.plan_instances.findFirst.mockResolvedValue({
        ...instance,
        plan_definition_id: null,
        started_at: null,
        created_at: new Date('2026-02-02T00:00:00Z'),
      });
      const result = await service.getActivePlanInstance('t-1');
      expect(result?.start_date).toBe('2026-02-02');
    });

    it('falls back to now when both started_at and created_at are null', async () => {
      prisma.plan_instances.findFirst.mockResolvedValue({
        ...instance,
        plan_definition_id: null,
        started_at: null,
        created_at: null,
      });
      const result = await service.getActivePlanInstance('t-1');
      expect(result?.start_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });

    it('omits template when definition has no name', async () => {
      prisma.plan_instances.findFirst.mockResolvedValue(instance);
      prisma.plan_definitions.findUnique.mockResolvedValue({
        name: null,
        monthly_price: '10',
        yearly_price: '100',
      });
      const result = await service.getActivePlanInstance('t-1');
      expect(result?.template).toBeUndefined();
      expect(result?.monthly_price).toBe('10.00');
    });

    it('keeps Decimal-backed prices as exact fixed-scale strings', async () => {
      prisma.plan_instances.findFirst.mockResolvedValue(instance);
      prisma.plan_definitions.findUnique.mockResolvedValue({
        name: 'Precise',
        monthly_price: '90071992547409.91',
        yearly_price: '1080863910568918.92',
      });
      prisma.tenants.findUnique.mockResolvedValue({ currency: 'ZAR' });

      const result = await service.getActivePlanInstance('t-1');

      expect(result?.monthly_price).toBe('90071992547409.91');
      expect(result?.annual_price).toBe('1080863910568918.92');
    });
  });
});
