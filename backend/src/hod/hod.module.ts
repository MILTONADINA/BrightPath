import { Module } from '@nestjs/common';
import { HodController } from './hod.controller';
import { HodDelegationsController } from './hod-delegations.controller';
import { HodAnalyticsController } from './hod-analytics.controller';
import { HodService } from './hod.service';
import { HodGradesService } from './hod-grades.service';
import { HodAnalyticsService } from './hod-analytics.service';
import { HodDepartmentStaffService } from './hod-department-staff.service';
import { PrismaModule } from '../prisma/prisma.module';
import { HodAnnouncementsController } from './hod-announcements.controller';
import { CommSendPermissionGuard } from '../communication/comm-send-permission.guard';

@Module({
  imports: [PrismaModule],
  controllers: [
    HodController,
    HodDelegationsController,
    HodAnalyticsController,
    HodAnnouncementsController,
  ],
  providers: [
    HodService,
    HodGradesService,
    HodAnalyticsService,
    HodDepartmentStaffService,
    CommSendPermissionGuard,
  ],
  exports: [HodService],
})
export class HodModule {}
