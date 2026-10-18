import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { FinancePlatformCatalogController } from './finance-platform-catalog.controller';

describe('FinancePlatformCatalogController', () => {
  const catalog = { listPlatformPlanInstances: jest.fn() };
  const controller = new FinancePlatformCatalogController(catalog as any);

  beforeEach(() => jest.clearAllMocks());

  it('forwards bounded paging to the cross-tenant plan catalog', () => {
    controller.planInstances({ page: 4, limit: 50 });
    expect(catalog.listPlatformPlanInstances).toHaveBeenCalledWith(4, 50);
  });

  it('is platform-admin only', () => {
    expect(
      Reflect.getMetadata(
        ROLES_KEY,
        FinancePlatformCatalogController.prototype.planInstances,
      ),
    ).toEqual([UserRole.PLATFORM_ADMIN]);
  });
});
