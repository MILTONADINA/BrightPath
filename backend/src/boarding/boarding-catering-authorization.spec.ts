import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { BoardingCateringController } from './boarding-catering.controller';

describe('canonical catering authorization profile', () => {
  const handlers = [
    BoardingCateringController.prototype.getStats,
    BoardingCateringController.prototype.listMealPlans,
    BoardingCateringController.prototype.createMealPlan,
    BoardingCateringController.prototype.listInventory,
    BoardingCateringController.prototype.listDietaryRequirements,
  ];

  it('grants COOK the routed dashboard and preserves administrators', () => {
    expect(handlers).not.toHaveLength(0);
    for (const handler of handlers) {
      const roles: string[] = Reflect.getMetadata(ROLES_KEY, handler) ?? [];
      expect(roles).not.toHaveLength(0);
      expect(roles).toContain(UserRole.COOK);
      expect(roles).toContain(UserRole.ADMIN);
      expect(roles).not.toContain(UserRole.CLEANER);
    }
  });
});
