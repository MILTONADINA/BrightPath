import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { LabInventoryController } from './lab-inventory.controller';

describe('canonical lab authorization profile', () => {
  const handlers = [
    LabInventoryController.prototype.createMaintenance,
    LabInventoryController.prototype.findAllMaintenance,
    LabInventoryController.prototype.completeMaintenance,
    LabInventoryController.prototype.createChemical,
    LabInventoryController.prototype.findAllChemicals,
    LabInventoryController.prototype.updateChemical,
    LabInventoryController.prototype.getStats,
  ];

  it('grants LAB_TECHNICIAN every dashboard operation and preserves admin', () => {
    expect(handlers).not.toHaveLength(0);
    for (const handler of handlers) {
      const roles: string[] = Reflect.getMetadata(ROLES_KEY, handler) ?? [];
      expect(roles).not.toHaveLength(0);
      expect(roles).toContain(UserRole.LAB_TECHNICIAN);
      expect(roles).toContain(UserRole.ADMIN);
      expect(roles).not.toContain(UserRole.COOK);
    }
  });
});
