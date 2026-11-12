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
import {
  COMM_CAPABILITY_GRANTS,
  DenyAllCommCapabilityGrants,
} from '../communication/outbox/comm-capability-grants';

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
    // FR-024 / OWNER-GRANT-001: the guard asks this source; no grant source is
    // decided, so every guarded send is refused (COMM_CAPABILITY_NOT_GRANTED).
    { provide: COMM_CAPABILITY_GRANTS, useClass: DenyAllCommCapabilityGrants },
  ],
  exports: [HodService],
})
export class HodModule {}
