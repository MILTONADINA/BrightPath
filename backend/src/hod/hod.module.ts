import { Module } from '@nestjs/common';
import { HodController } from './hod.controller';
import { DepartmentMeansController } from './means/department-means.controller';
import { DepartmentMeansService } from './means/department-means.service';
import { HodDelegationsController } from './hod-delegations.controller';
import { HodAnalyticsController } from './hod-analytics.controller';
import { HodService } from './hod.service';
import { HodGradesService } from './hod-grades.service';
import { HodAnalyticsService } from './hod-analytics.service';
import { HodDepartmentStaffService } from './hod-department-staff.service';
import { PrismaModule } from '../prisma/prisma.module';
import { HodAnnouncementsController } from './hod-announcements.controller';
import { CommSendPermissionGuard } from '../communication/comm-send-permission.guard';
import { COMM_CAPABILITY_GRANTS } from '../communication/outbox/comm-capability-grants';
import { StoredCommCapabilityGrants } from '../communication/outbox/comm-stored-grants';

@Module({
  imports: [PrismaModule],
  controllers: [
    HodController,
    HodDelegationsController,
    HodAnalyticsController,
    HodAnnouncementsController,
    DepartmentMeansController,
  ],
  providers: [
    HodService,
    HodGradesService,
    HodAnalyticsService,
    HodDepartmentStaffService,
    DepartmentMeansService,
    CommSendPermissionGuard,
    // FR-024 / feature 30 FR-073: the stored named school grants.
    { provide: COMM_CAPABILITY_GRANTS, useClass: StoredCommCapabilityGrants },
  ],
  exports: [HodService],
})
export class HodModule {}
