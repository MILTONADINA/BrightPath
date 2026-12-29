import { SuggestMessageDto } from './dto/ai.dto';
import { requestFixture } from '../../test/request-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { FeatureEntitlementGuard } from '../entitlements/feature-entitlement.guard';
import { REQUIRED_ENTITLEMENT_KEY } from '../entitlements/feature-entitlement.guard';
import { QuotaCounterKey } from '../entitlements/quota-counter-key';
import { ForbiddenException } from '@nestjs/common';

describe('AiController', () => {
  let controller: AiController;
  const aiServiceMock = {
    getSettings: jest.fn().mockResolvedValue({ enabled: true }),
    ensureSettings: jest.fn().mockResolvedValue({ enabled: true }),
    updateSettings: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AiController],
      providers: [{ provide: AiService, useValue: aiServiceMock }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(FeatureEntitlementGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AiController>(AiController);
  });

  describe('endpoints', () => {
    let ctrl: AiController;
    const mockService = {
      getSettings: jest.fn().mockResolvedValue({ enabled: true }),
      ensureSettings: jest.fn().mockResolvedValue({ enabled: true }),
      updateSettings: jest.fn().mockResolvedValue(undefined),
      suggestMessage: jest.fn().mockReturnValue({ suggestion: 'Hello' }),
      generateHomework: jest.fn().mockReturnValue({ homework: 'Q1' }),
      translate: jest.fn().mockReturnValue({ translated: 'Bonjour' }),
    };

    const req = {
      user: { sub: 'u1', tenant_id: 't1' },
      organizationScope: { tenantWide: true, organizationIds: [] },
    } as any;

    beforeEach(async () => {
      const mod = await Test.createTestingModule({
        controllers: [AiController],
        providers: [{ provide: AiService, useValue: mockService }],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(FeatureEntitlementGuard)
        .useValue({ canActivate: () => true })
        .compile();
      ctrl = mod.get<AiController>(AiController);
      jest.clearAllMocks();
    });

    it('getSettings should pass tenant_id from request', async () => {
      await ctrl.getSettings(req);
      expect(mockService.getSettings).toHaveBeenCalledWith('t1');
    });

    it.each(['getSettings', 'ensureSettings', 'updateSettings'])(
      '%s denies a school-scoped role because settings are tenant-global',
      async (method) => {
        const scoped = {
          user: { sub: 'u1', tenant_id: 't1' },
          organizationScope: {
            tenantWide: false,
            organizationIds: ['school-a'],
          },
        } as any;
        const call =
          method === 'updateSettings'
            ? ctrl.updateSettings({ daily_limit: 1 } as any, scoped)
            : method === 'ensureSettings'
              ? ctrl.ensureSettings(scoped)
              : ctrl.getSettings(scoped);
        await expect(Promise.resolve(call)).rejects.toBeInstanceOf(
          ForbiddenException,
        );
      },
    );

    it('ensureSettings should pass tenant_id from request', async () => {
      await ctrl.ensureSettings(req);
      expect(mockService.ensureSettings).toHaveBeenCalledWith('t1');
    });

    it('updateSettings should delegate with tenant_id and return success', async () => {
      const result = await ctrl.updateSettings({ enabled: false } as any, req);
      expect(mockService.updateSettings).toHaveBeenCalledWith('t1', {
        enabled: false,
      });
      expect(result).toEqual({ success: true });
    });

    it('suggestMessage should delegate with tenant_id from request', () => {
      ctrl.suggestMessage(
        {
          context: 'ctx',
          recipientType: 'parent',
          messageType: 'reminder',
        } as any,
        req,
      );
      expect(mockService.suggestMessage).toHaveBeenCalledWith(
        't1',
        'ctx',
        'parent',
        'reminder',
      );
    });

    it('generateHomework should delegate with tenant_id from request', () => {
      const dto = { subject: 'Math', level: 'Grade 5' } as any;
      ctrl.generateHomework(dto, req);
      expect(mockService.generateHomework).toHaveBeenCalledWith('t1', dto);
    });

    it('translate should delegate with tenant_id, text, from, to', () => {
      ctrl.translate({ text: 'Hello', from: 'en', to: 'fr' } as any, req);
      expect(mockService.translate).toHaveBeenCalledWith(
        't1',
        'Hello',
        'en',
        'fr',
      );
    });

    it('suggestMessage refuses with a 403 when tenant_id is missing', () => {
      expect(() =>
        ctrl.suggestMessage(
          Object.assign(new SuggestMessageDto(), {
            context: 'ctx',
            recipientType: 'parent',
            messageType: 'reminder',
          }),
          requestFixture({ user: {} }),
        ),
      ).toThrow(ForbiddenException);
      expect(mockService.suggestMessage).not.toHaveBeenCalled();
    });

    it('getSettings refuses with a 403 when tenant_id is missing', async () => {
      await expect(
        ctrl.getSettings(
          requestFixture({
            user: {},
            organizationScope: { tenantWide: true, organizationIds: [] },
          }),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockService.getSettings).not.toHaveBeenCalled();
    });
  });

  it.each([
    ['suggestMessage', QuotaCounterKey.AI_MESSAGES],
    ['generateHomework', QuotaCounterKey.AI_HOMEWORK],
    ['translate', QuotaCounterKey.AI_TRANSLATIONS],
  ])('marks %s with its authoritative paid-plan feature', (method, key) => {
    expect(
      Reflect.getMetadata(
        REQUIRED_ENTITLEMENT_KEY,
        AiController.prototype[method as keyof AiController],
      ),
    ).toBe(key);
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('getSettings — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.getSettings, controller, [{}]),
      ForbiddenException,
    );
  });

  it('getSettings — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getSettings, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            organizationScope: { tenantWide: true, organizationIds: [] },
          },
        ]),
      ForbiddenException,
    );
  });

  it('ensureSettings — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.ensureSettings, controller, [{}]),
      ForbiddenException,
    );
  });

  it('ensureSettings — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.ensureSettings, controller, [
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            organizationScope: { tenantWide: true, organizationIds: [] },
          },
        ]),
      ForbiddenException,
    );
  });

  it('updateSettings — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.updateSettings, controller, [{}, {}]),
      ForbiddenException,
    );
  });

  it('updateSettings — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.updateSettings, controller, [
          {},
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
            organizationScope: { tenantWide: true, organizationIds: [] },
          },
        ]),
      ForbiddenException,
    );
  });

  const serviceMockBags = (): Record<string, object> => ({
    aiService: aiServiceMock,
  });
  const mocksIn = (
    value: object,
    path: string,
    depth: number,
  ): [string, jest.Mock][] =>
    Object.entries(value).flatMap(([key, v]): [string, jest.Mock][] =>
      jest.isMockFunction(v)
        ? [[path + '.' + key, v]]
        : v && typeof v === 'object' && depth < 2
          ? mocksIn(v, path + '.' + key, depth + 1)
          : [],
    );
  const allServiceMocks = (): [string, jest.Mock][] =>
    Object.entries(serviceMockBags()).flatMap(([bag, value]) =>
      mocksIn(value, bag, 0),
    );
  const calledServiceMocks = (): { method: string; args: unknown[][] }[] =>
    allServiceMocks()
      .filter(([, m]) => m.mock.calls.length > 0)
      .map(([method, m]) => ({ method, args: m.mock.calls }));
  /** The malformed request is refused with `error` and no service (hence no Prisma call) runs. */
  async function expectRefusedBeforeAnyService(
    call: () => unknown,
    error: new (...args: never[]) => Error,
  ): Promise<void> {
    // An empty list would make the last line unable to fail.
    expect(allServiceMocks().length).toBeGreaterThan(0);
    allServiceMocks().forEach(([, m]) => m.mockClear());
    await expect(Promise.resolve().then(call)).rejects.toThrow(error);
    expect(calledServiceMocks()).toEqual([]);
  }
});
