import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { BoardingAllocationsController } from './boarding-allocations.controller';
import { BoardingExeatMessController } from './boarding-exeat-mess.controller';
import { BoardingExeatCustodyController } from './boarding-exeat-custody.controller';
import { BoardingExeatReviewController } from './boarding-exeat-review.controller';
import { BoardingMessController } from './boarding-mess.controller';
import { BoardingController } from './boarding.controller';

describe('canonical matron welfare authorization profile', () => {
  const dashboardHandlers = [
    BoardingMessController.prototype.getStats,
    BoardingController.prototype.findAllDormitories,
    BoardingAllocationsController.prototype.findAllocations,
    BoardingExeatMessController.prototype.createExeat,
    BoardingExeatMessController.prototype.findExeats,
    // The approve/reject routes were merged into one leave decision route (FR-005).
    BoardingExeatReviewController.prototype.decideLeave,
    BoardingExeatCustodyController.prototype.recordExeatReturn,
  ];

  it('grants MATRON every dashboard API while preserving admin and denying unrelated support', () => {
    expect(dashboardHandlers).not.toHaveLength(0);
    for (const handler of dashboardHandlers) {
      const roles: string[] = Reflect.getMetadata(ROLES_KEY, handler) ?? [];
      expect(roles).not.toHaveLength(0);
      expect(roles).toContain(UserRole.MATRON);
      expect(roles).toContain(UserRole.ADMIN);
      expect(roles).not.toContain(UserRole.COOK);
    }
  });
});
