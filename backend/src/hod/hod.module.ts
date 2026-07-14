import { Module } from '@nestjs/common';
import { HodController } from './hod.controller';
import { HodDelegationsController } from './hod-delegations.controller';
import { HodAnalyticsController } from './hod-analytics.controller';
import { HodService } from './hod.service';
import { HodGradesService } from './hod-grades.service';
import { HodAnalyticsService } from './hod-analytics.service';
import { HodDepartmentStaffService } from './hod-department-staff.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    HodController,
    HodDelegationsController,
    HodAnalyticsController,
  ],
  providers: [
    HodService,
    HodGradesService,
    HodAnalyticsService,
    HodDepartmentStaffService,
  ],
  exports: [HodService],
})
export class HodModule {}
