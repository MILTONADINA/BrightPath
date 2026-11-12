import { Module } from '@nestjs/common';
import { BoardingController } from './boarding.controller';
import { BoardingRoomsController } from './boarding-rooms.controller';
import { BoardingExeatMessController } from './boarding-exeat-mess.controller';
import { BoardingExeatReviewController } from './boarding-exeat-review.controller';
import { BoardingLeaveReviewController } from './boarding-leave-review.controller';
import { BoardingExeatCustodyController } from './boarding-exeat-custody.controller';
import { BoardingReturnReconciliationController } from './boarding-return-reconciliation.controller';
import { BoardingHandoverController } from './boarding-handover.controller';
import { BoardingWelfareEventController } from './boarding-welfare-event.controller';
import { BoardingPlacementPolicyController } from './boarding-placement-policy.controller';
import { BoardingLeavePolicyController } from './boarding-leave-policy.controller';
import { BoardingDashboardController } from './boarding-dashboard.controller';
import { BoardingOccupancyController } from './boarding-occupancy.controller';
import { BoardingRollCallController } from './boarding-roll-call.controller';
import { BoardingMessController } from './boarding-mess.controller';
import { BoardingAllocationsController } from './boarding-allocations.controller';
import { BoardingPlacementsController } from './boarding-placements.controller';
import { BoardingPlacementListController } from './boarding-placement-list.controller';
import { BoardingReconciliationItemsController } from './boarding-reconciliation-items.controller';
import { BoardingHostelsController } from './boarding-hostels.controller';
import { BoardingCateringController } from './boarding-catering.controller';
import { BoardingWardenController } from './boarding-warden.controller';
import { BoardingService } from './boarding.service';
import { BoardingRoomsService } from './boarding-rooms.service';
import { BoardingAllocationsService } from './boarding-allocations.service';
import { BoardingExeatService } from './boarding-exeat.service';
import { BoardingStatsService } from './boarding-stats.service';
import { BoardingHostelsService } from './boarding-hostels.service';
import { BoardingCateringService } from './boarding-catering.service';
import { BoardingWardenService } from './boarding-warden.service';
import { BoardingWardenAllocationsService } from './boarding-warden-allocations.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    BoardingController,
    BoardingRoomsController,
    BoardingExeatMessController,
    BoardingExeatReviewController,
    BoardingLeaveReviewController,
    BoardingExeatCustodyController,
    BoardingReturnReconciliationController,
    BoardingReconciliationItemsController,
    BoardingHandoverController,
    BoardingWelfareEventController,
    BoardingPlacementPolicyController,
    BoardingLeavePolicyController,
    BoardingMessController,
    BoardingAllocationsController,
    BoardingPlacementsController,
    BoardingPlacementListController,
    BoardingHostelsController,
    BoardingCateringController,
    BoardingWardenController,
    BoardingDashboardController,
    BoardingOccupancyController,
    BoardingRollCallController,
  ],
  providers: [
    BoardingService,
    BoardingRoomsService,
    BoardingAllocationsService,
    BoardingExeatService,
    BoardingStatsService,
    BoardingHostelsService,
    BoardingCateringService,
    BoardingWardenService,
    BoardingWardenAllocationsService,
  ],
  exports: [BoardingService],
})
export class BoardingModule {}
