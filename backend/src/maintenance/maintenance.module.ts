import { Module } from '@nestjs/common';
import { MaintenanceRequestsController } from './maintenance-requests.controller';
import { MaintenanceRequestsService } from './maintenance-requests.service';
import { MaintenanceFacilitiesController } from './maintenance-facilities.controller';
import { MaintenanceFacilitiesService } from './maintenance-facilities.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [MaintenanceRequestsController, MaintenanceFacilitiesController],
  providers: [MaintenanceRequestsService, MaintenanceFacilitiesService],
})
export class MaintenanceModule {}
