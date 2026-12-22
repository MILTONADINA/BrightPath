import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
  ForbiddenException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request = require('supertest');
import { BoardingCateringController } from './boarding-catering.controller';
import { BoardingCateringService } from './boarding-catering.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { CreateMealPlanDto } from './dto/catering.dto';
import type { BoardingRequest } from './boarding-request-scope.helper';

const SCHOOL_A_SCOPE = {
  tenantWide: false,
  organizationIds: ['school-a'],
};
const EMPTY_SCOPE = { tenantWide: false, organizationIds: [] };

/**
 * Mirrors the real service surface: a renamed/removed method breaks the type,
 * so the mock can never drift into blessing a call that no longer exists.
 */
type CateringServiceMock = Record<keyof BoardingCateringService, jest.Mock>;

const STATS = {
  dailyMeals: 3,
  scheduledMeals: 9,
  lowStock: 2,
  pendingOrders: 1,
};
const MEAL_PLANS = [
  { id: 'mp1', date: '2026-06-12', meal_type: 'lunch', main_course: 'Ugali' },
];
const INVENTORY = [{ id: 'ki1', name: 'Maize flour', quantity: 4 }];
const DIETARY = [{ type: 'Halal', count: 12 }];
const CREATED = { id: 'mp1', tenant_id: 'tenant-1', meal_type: 'lunch' };

const newServiceMock = (): CateringServiceMock => ({
  getStats: jest.fn().mockResolvedValue(STATS),
  listMealPlans: jest.fn().mockResolvedValue(MEAL_PLANS),
  createMealPlan: jest.fn().mockResolvedValue(CREATED),
  listInventory: jest.fn().mockResolvedValue(INVENTORY),
  listDietaryRequirements: jest.fn().mockResolvedValue(DIETARY),
});

const validMealPlan = {
  date: '2026-06-12',
  meal_type: 'lunch',
  main_course: 'Ugali na Sukuma',
  sides: 'Chapati',
};

// The JWT is the ONLY source of tenant_id: Prisma runs as service_role and
// bypasses RLS, so a handler that took the tenant from anywhere else (query,
// body, header) would be a cross-tenant read/write.
const reqWithTenant = (tenantId = 'tenant-1', query: unknown = {}) =>
  ({
    user: { sub: 'user-1', userId: 'user-1', tenant_id: tenantId },
    organizationScope: SCHOOL_A_SCOPE,
    query,
  }) as unknown as BoardingRequest;
/** Authenticated, but the JWT carries no tenant claim. */
const reqWithoutTenant = () =>
  ({ user: { sub: 'user-1', userId: 'user-1' } }) as unknown as BoardingRequest;
/** No user at all (exercises the `req.user?.` optional chain). */
const reqWithoutUser = () => ({}) as unknown as BoardingRequest;

describe('BoardingCateringController', () => {
  let controller: BoardingCateringController;
  let service: CateringServiceMock;

  beforeEach(async () => {
    // Fresh mocks per test: no implementation or call history leaks across
    // tests, so no test depends on ordering.
    service = newServiceMock();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BoardingCateringController],
      providers: [{ provide: BoardingCateringService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(BoardingCateringController);
  });

  describe('getStats', () => {
    it('returns the service stats scoped to the JWT tenant', async () => {
      await expect(controller.getStats(reqWithTenant())).resolves.toEqual(
        STATS,
      );
      expect(service.getStats).toHaveBeenCalledTimes(1);
      expect(service.getStats).toHaveBeenCalledWith('tenant-1', SCHOOL_A_SCOPE);
    });

    it('scopes to the JWT tenant, not one supplied by the caller', async () => {
      await controller.getStats(
        reqWithTenant('tenant-1', { tenant_id: 'tenant-victim' }),
      );
      expect(service.getStats).toHaveBeenCalledWith('tenant-1', SCHOOL_A_SCOPE);
      expect(service.getStats).not.toHaveBeenCalledWith('tenant-victim');
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      await expect(
        (async () => controller.getStats(reqWithoutTenant()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(service).forEach((fn) => expect(fn).not.toHaveBeenCalled());
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      await expect(
        (async () => controller.getStats(reqWithoutUser()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(service).forEach((fn) => expect(fn).not.toHaveBeenCalled());
    });

    it('fails closed when RolesGuard did not attach organization scope', async () => {
      await controller.getStats({
        user: { sub: 'user-1', tenant_id: 'tenant-1' },
      } as BoardingRequest);
      expect(service.getStats).toHaveBeenCalledWith('tenant-1', EMPTY_SCOPE);
    });

    it('propagates a service failure instead of reporting an empty dashboard', async () => {
      service.getStats.mockRejectedValueOnce(new Error('TAGGED_STATS_FAIL'));
      await expect(controller.getStats(reqWithTenant())).rejects.toThrow(
        'TAGGED_STATS_FAIL',
      );
    });
  });

  describe('listMealPlans', () => {
    it('returns the plans and forwards the pipe-resolved numeric limit', async () => {
      await expect(
        controller.listMealPlans(reqWithTenant(), 7),
      ).resolves.toEqual(MEAL_PLANS);
      expect(service.listMealPlans).toHaveBeenCalledWith(
        'tenant-1',
        7,
        SCHOOL_A_SCOPE,
      );
    });

    it('ignores a limit smuggled through the query object', async () => {
      // The handler must use only the pipe-resolved parameter; reading
      // req.query directly would bypass DefaultValuePipe/ParseIntPipe.
      await controller.listMealPlans(
        reqWithTenant('tenant-1', { limit: '999' }),
        5,
      );
      expect(service.listMealPlans).toHaveBeenCalledWith(
        'tenant-1',
        5,
        SCHOOL_A_SCOPE,
      );
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      await expect(
        (async () => controller.listMealPlans(reqWithoutTenant(), 14))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(service).forEach((fn) => expect(fn).not.toHaveBeenCalled());
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      await expect(
        (async () => controller.listMealPlans(reqWithoutUser(), 14))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(service).forEach((fn) => expect(fn).not.toHaveBeenCalled());
    });

    it('propagates a service failure instead of returning an empty list', async () => {
      service.listMealPlans.mockRejectedValueOnce(
        new Error('TAGGED_MEAL_PLANS_FAIL'),
      );
      await expect(
        controller.listMealPlans(reqWithTenant(), 14),
      ).rejects.toThrow('TAGGED_MEAL_PLANS_FAIL');
    });
  });

  describe('createMealPlan', () => {
    it('returns the created row and writes under the JWT tenant', async () => {
      const dto = { ...validMealPlan } as CreateMealPlanDto;
      await expect(
        controller.createMealPlan(dto, reqWithTenant()),
      ).resolves.toEqual(CREATED);
      expect(service.createMealPlan).toHaveBeenCalledWith(
        'tenant-1',
        dto,
        SCHOOL_A_SCOPE,
      );
    });

    it('ignores a tenant_id smuggled into the body', async () => {
      const dto = {
        ...validMealPlan,
        tenant_id: 'tenant-victim',
      } as unknown as CreateMealPlanDto;
      await controller.createMealPlan(dto, reqWithTenant());
      expect(service.createMealPlan.mock.calls[0][0]).toBe('tenant-1');
      expect(service.createMealPlan).not.toHaveBeenCalledWith(
        'tenant-victim',
        expect.anything(),
      );
    });

    it('rejects with 403 and writes NOTHING when the JWT has no tenant', () => {
      const dto = { ...validMealPlan } as CreateMealPlanDto;
      expect(() => controller.createMealPlan(dto, reqWithoutTenant())).toThrow(
        ForbiddenException,
      );
      expect(() => controller.createMealPlan(dto, reqWithoutTenant())).toThrow(
        'Tenant context required',
      );
      // An unscoped INSERT must never reach the service — a row with an empty
      // tenant is unowned data, not a harmless no-op.
      expect(service.createMealPlan).not.toHaveBeenCalled();
    });

    it('rejects with 403 and writes NOTHING when there is no user', () => {
      const dto = { ...validMealPlan } as CreateMealPlanDto;
      expect(() => controller.createMealPlan(dto, reqWithoutUser())).toThrow(
        ForbiddenException,
      );
      expect(service.createMealPlan).not.toHaveBeenCalled();
    });

    it('propagates a failed insert instead of pretending it succeeded', async () => {
      service.createMealPlan.mockRejectedValueOnce(
        new Error('TAGGED_INSERT_FAIL'),
      );
      await expect(
        controller.createMealPlan(
          { ...validMealPlan } as CreateMealPlanDto,
          reqWithTenant(),
        ),
      ).rejects.toThrow('TAGGED_INSERT_FAIL');
    });
  });

  describe('listInventory', () => {
    it('returns the inventory scoped to the JWT tenant', async () => {
      await expect(controller.listInventory(reqWithTenant())).resolves.toEqual(
        INVENTORY,
      );
      expect(service.listInventory).toHaveBeenCalledWith(
        'tenant-1',
        SCHOOL_A_SCOPE,
      );
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      await expect(
        (async () => controller.listInventory(reqWithoutTenant()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(service).forEach((fn) => expect(fn).not.toHaveBeenCalled());
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      await expect(
        (async () => controller.listInventory(reqWithoutUser()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(service).forEach((fn) => expect(fn).not.toHaveBeenCalled());
    });

    it('propagates a service failure instead of returning an empty list', async () => {
      service.listInventory.mockRejectedValueOnce(
        new Error('TAGGED_INVENTORY_FAIL'),
      );
      await expect(controller.listInventory(reqWithTenant())).rejects.toThrow(
        'TAGGED_INVENTORY_FAIL',
      );
    });
  });

  describe('listDietaryRequirements', () => {
    it('returns the aggregated counts scoped to the JWT tenant', async () => {
      await expect(
        controller.listDietaryRequirements(reqWithTenant()),
      ).resolves.toEqual(DIETARY);
      expect(service.listDietaryRequirements).toHaveBeenCalledWith(
        'tenant-1',
        SCHOOL_A_SCOPE,
      );
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      await expect(
        (async () => controller.listDietaryRequirements(reqWithoutTenant()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(service).forEach((fn) => expect(fn).not.toHaveBeenCalled());
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      await expect(
        (async () => controller.listDietaryRequirements(reqWithoutUser()))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(service).forEach((fn) => expect(fn).not.toHaveBeenCalled());
    });

    it('propagates a service failure instead of returning an empty list', async () => {
      service.listDietaryRequirements.mockRejectedValueOnce(
        new Error('TAGGED_DIETARY_FAIL'),
      );
      await expect(
        controller.listDietaryRequirements(reqWithTenant()),
      ).rejects.toThrow('TAGGED_DIETARY_FAIL');
    });
  });
});

/**
 * HTTP contract: the parameter pipes and the routed paths are part of the
 * controller's behaviour and are invisible to direct method calls. The
 * ValidationPipe options mirror src/app-setup.ts (whitelist +
 * forbidNonWhitelisted + transform) so body handling matches production.
 */
describe('BoardingCateringController HTTP contract', () => {
  const HTTP_TENANT = 'tenant-http';
  let app: INestApplication;
  const service = newServiceMock();

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [BoardingCateringController],
      providers: [{ provide: BoardingCateringService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        // Stand in for the JWT strategy: attach the authenticated tenant.
        canActivate: (ctx: ExecutionContext) => {
          const scopedRequest = ctx
            .switchToHttp()
            .getRequest<BoardingRequest>();
          scopedRequest.user = {
            sub: 'user-1',
            userId: 'user-1',
            tenant_id: HTTP_TENANT,
          };
          scopedRequest.organizationScope = SCHOOL_A_SCOPE;
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    service.getStats.mockResolvedValue(STATS);
    service.listMealPlans.mockResolvedValue(MEAL_PLANS);
    service.createMealPlan.mockResolvedValue(CREATED);
    service.listInventory.mockResolvedValue(INVENTORY);
    service.listDietaryRequirements.mockResolvedValue(DIETARY);
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves operational catering reads but refuses the unapproved dietary projection', async () => {
    const stats = await request(app.getHttpServer())
      .get('/boarding/catering/stats')
      .expect(200);
    expect(stats.body).toEqual(STATS);

    const inventory = await request(app.getHttpServer())
      .get('/boarding/catering/inventory')
      .expect(200);
    expect(inventory.body).toEqual(INVENTORY);

    const dietary = await request(app.getHttpServer())
      .get('/boarding/catering/dietary-requirements')
      .expect(503);
    expect(dietary.body).toMatchObject({
      success: false,
      data: null,
      error: {
        code: 'BOARDING_DIETARY_PROJECTION_NOT_AVAILABLE',
        client_transition: 'unavailable',
        retryable: false,
      },
    });

    expect(service.getStats).toHaveBeenCalledWith(HTTP_TENANT, SCHOOL_A_SCOPE);
    expect(service.listInventory).toHaveBeenCalledWith(
      HTTP_TENANT,
      SCHOOL_A_SCOPE,
    );
    expect(service.listDietaryRequirements).not.toHaveBeenCalled();
  });

  it('defaults limit to 14 when the query param is absent', async () => {
    const response = await request(app.getHttpServer())
      .get('/boarding/catering/meal-plans')
      .expect(200);
    expect(response.body).toEqual(MEAL_PLANS);
    expect(service.listMealPlans).toHaveBeenCalledWith(
      HTTP_TENANT,
      14,
      SCHOOL_A_SCOPE,
    );
  });

  it('parses limit into a number, not the raw query string', async () => {
    await request(app.getHttpServer())
      .get('/boarding/catering/meal-plans?limit=7')
      .expect(200);
    // toBe distinguishes 7 from '7': a string would be interpolated into the
    // raw SQL LIMIT via the query parameter binding.
    expect(service.listMealPlans.mock.calls[0][1]).toBe(7);
  });

  it('never forwards NaN into the SQL LIMIT for a non-numeric limit', async () => {
    // Production pipe order is global → param, so the global ValidationPipe
    // coerces 'abc' to NaN first and DefaultValuePipe(14) substitutes the
    // default (NaN is nil-like to it) — the request succeeds on 14 rather than
    // 400ing. What must never happen is NaN reaching the raw `LIMIT`.
    await request(app.getHttpServer())
      .get('/boarding/catering/meal-plans?limit=abc')
      .expect(200);
    const forwarded = service.listMealPlans.mock.calls[0][1] as number;
    expect(Number.isFinite(forwarded)).toBe(true);
    expect(forwarded).toBe(14);
  });

  it('400s a fractional limit rather than truncating it silently', async () => {
    await request(app.getHttpServer())
      .get('/boarding/catering/meal-plans?limit=7.5')
      .expect(400);
    expect(service.listMealPlans).not.toHaveBeenCalled();
  });

  it('surfaces a read failure as a 500, never as an empty list', async () => {
    service.listMealPlans.mockRejectedValueOnce(
      new Error('TAGGED_MEAL_PLANS_HTTP_FAIL'),
    );
    const response = await request(app.getHttpServer())
      .get('/boarding/catering/meal-plans')
      .expect(500);
    expect(response.body).not.toEqual([]);
  });

  it('creates a meal plan under the JWT tenant and returns the row', async () => {
    const response = await request(app.getHttpServer())
      .post('/boarding/catering/meal-plans')
      .send(validMealPlan)
      .expect(201);
    expect(response.body).toEqual(CREATED);
    expect(service.createMealPlan).toHaveBeenCalledWith(
      HTTP_TENANT,
      expect.objectContaining({
        date: validMealPlan.date,
        meal_type: 'lunch',
        main_course: validMealPlan.main_course,
        sides: 'Chapati',
      }),
      SCHOOL_A_SCOPE,
    );
    // The tenant can only come from the JWT, so it must not appear in the
    // payload the service receives.
    expect(
      Object.keys(service.createMealPlan.mock.calls[0][1] as object),
    ).not.toContain('tenant_id');
  });

  it('rejects a body carrying its own tenant_id without writing', async () => {
    await request(app.getHttpServer())
      .post('/boarding/catering/meal-plans')
      .send({ ...validMealPlan, tenant_id: 'tenant-victim' })
      .expect(400);
    expect(service.createMealPlan).not.toHaveBeenCalled();
  });

  it('rejects an unknown meal_type without writing', async () => {
    await request(app.getHttpServer())
      .post('/boarding/catering/meal-plans')
      .send({ ...validMealPlan, meal_type: 'brunch' })
      .expect(400);
    expect(service.createMealPlan).not.toHaveBeenCalled();
  });

  it('rejects a missing main_course without writing', async () => {
    await request(app.getHttpServer())
      .post('/boarding/catering/meal-plans')
      .send({ date: validMealPlan.date, meal_type: 'lunch' })
      .expect(400);
    expect(service.createMealPlan).not.toHaveBeenCalled();
  });
});

/**
 * The param pipes the controller itself declares, isolated from the global
 * ValidationPipe. This pins `@Query('limit', new DefaultValuePipe(14),
 * ParseIntPipe)`: without ParseIntPipe the raw string 'abc' would flow into the
 * service and on into the raw-SQL LIMIT.
 */
describe('BoardingCateringController declared query pipes', () => {
  let app: INestApplication;
  const service = newServiceMock();

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: [BoardingCateringController],
      providers: [{ provide: BoardingCateringService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (ctx: ExecutionContext) => {
          const scopedRequest = ctx
            .switchToHttp()
            .getRequest<BoardingRequest>();
          scopedRequest.user = {
            sub: 'user-1',
            userId: 'user-1',
            tenant_id: 'tenant-pipes',
          };
          scopedRequest.organizationScope = SCHOOL_A_SCOPE;
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();
    await app.init();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    service.listMealPlans.mockResolvedValue(MEAL_PLANS);
  });

  afterAll(async () => {
    await app.close();
  });

  it('400s a non-numeric limit and never reaches the service', async () => {
    await request(app.getHttpServer())
      .get('/boarding/catering/meal-plans?limit=abc')
      .expect(400);
    expect(service.listMealPlans).not.toHaveBeenCalled();
  });

  it('converts the raw query string into a number', async () => {
    await request(app.getHttpServer())
      .get('/boarding/catering/meal-plans?limit=7')
      .expect(200);
    expect(service.listMealPlans).toHaveBeenCalledWith(
      'tenant-pipes',
      7,
      SCHOOL_A_SCOPE,
    );
  });

  it('applies the default of 14 when limit is absent', async () => {
    await request(app.getHttpServer())
      .get('/boarding/catering/meal-plans')
      .expect(200);
    expect(service.listMealPlans).toHaveBeenCalledWith(
      'tenant-pipes',
      14,
      SCHOOL_A_SCOPE,
    );
  });
});
