import { Module } from '@nestjs/common';
import { MaintenanceRequestsController } from './maintenance-requests.controller';
import { MaintenanceRequestsService } from './maintenance-requests.service';
import { MaintenanceFacilitiesController } from './maintenance-facilities.controller';
import { MaintenanceFacilitiesService } from './maintenance-facilities.service';
import { MaintenanceCompletionCorrectionController } from './maintenance-completion-correction.controller';
import { MaintenanceCompletionCorrectionService } from './maintenance-completion-correction.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    MaintenanceRequestsController,
    MaintenanceFacilitiesController,
    // FR-006: POST /maintenance/work-orders/:id/completion-corrections.
    MaintenanceCompletionCorrectionController,
  ],
  providers: [
    MaintenanceRequestsService,
    MaintenanceFacilitiesService,
    MaintenanceCompletionCorrectionService,
  ],
})
export class MaintenanceModule {}
