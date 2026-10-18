import { Module } from '@nestjs/common';
import { AttendanceService } from './attendance.service';
import { AttendanceRecordsService } from './attendance-records.service';
import { AttendanceBulkService } from './attendance-bulk.service';
import { AttendanceMarkService } from './attendance-mark.service';
import { AttendanceStatsService } from './attendance-stats.service';
import { AttendanceTrendsService } from './attendance-trends.service';
import { AttendanceSessionsService } from './attendance-sessions.service';
import { AttendanceController } from './attendance.controller';
import { AttendanceWriteController } from './attendance-write.controller';
import { AttendanceStatsController } from './attendance-stats.controller';
import { AttendanceSessionsController } from './attendance-sessions.controller';
import { AttendanceMarkableClassesController } from './attendance-markable-classes.controller';
import { AttendanceMarkableClassesService } from './attendance-markable-classes.service';
import { NotificationModule } from '../notifications/notification.module';

@Module({
  imports: [NotificationModule],
  providers: [
    AttendanceService,
    AttendanceRecordsService,
    AttendanceBulkService,
    AttendanceMarkService,
    AttendanceStatsService,
    AttendanceTrendsService,
    AttendanceSessionsService,
    AttendanceMarkableClassesService,
  ],
  controllers: [
    AttendanceController,
    AttendanceWriteController,
    AttendanceStatsController,
    AttendanceSessionsController,
    AttendanceMarkableClassesController,
  ],
  exports: [AttendanceService],
})
export class AttendanceModule {}
