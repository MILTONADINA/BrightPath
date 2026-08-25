import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { LabController } from './lab.controller';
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

  const dashboardReads = [
    LabController.prototype.findAllEquipment,
    LabInventoryController.prototype.findAllMaintenance,
    LabInventoryController.prototype.findAllChemicals,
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

  it('grants canonical TECHNICIAN all four dashboard reads', () => {
    for (const handler of dashboardReads) {
      const roles: string[] = Reflect.getMetadata(ROLES_KEY, handler) ?? [];
      expect(roles).toContain(UserRole.TECHNICIAN);
      expect(roles).toContain(UserRole.LAB_TECHNICIAN);
    }

    for (const handler of [
      LabController.prototype.updateEquipmentStatus,
      LabInventoryController.prototype.createMaintenance,
      LabInventoryController.prototype.completeMaintenance,
      LabInventoryController.prototype.createChemical,
      LabInventoryController.prototype.updateChemical,
    ]) {
      const roles: string[] = Reflect.getMetadata(ROLES_KEY, handler) ?? [];
      expect(roles).toContain(UserRole.TECHNICIAN);
    }
  });

  it('grants LAB_TECHNICIAN the equipment list, detail, and status handlers', () => {
    for (const handler of [
      LabController.prototype.findAllEquipment,
      LabController.prototype.findEquipment,
      LabController.prototype.updateEquipmentStatus,
    ]) {
      const roles: string[] = Reflect.getMetadata(ROLES_KEY, handler) ?? [];
      expect(roles).toContain(UserRole.LAB_TECHNICIAN);
      expect(roles).toContain(UserRole.ADMIN);
      expect(roles).not.toContain(UserRole.COOK);
    }
  });
});
