import { Module } from '@nestjs/common';
import { AttendanceService } from './attendance.service';
import { AttendanceRecordsService } from './attendance-records.service';
import { AttendanceBulkService } from './attendance-bulk.service';
import { AttendanceStatsService } from './attendance-stats.service';
import { AttendanceController } from './attendance.controller';
import { NotificationModule } from '../notifications/notification.module';

@Module({
  imports: [NotificationModule],
  providers: [AttendanceService, AttendanceRecordsService, AttendanceBulkService, AttendanceStatsService],
  controllers: [AttendanceController],
  exports: [AttendanceService],
})
export class AttendanceModule {}
