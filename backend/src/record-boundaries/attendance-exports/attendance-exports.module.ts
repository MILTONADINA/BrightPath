import { Module } from '@nestjs/common';
import { RecordBoundariesAttendanceExportsController } from './attendance-exports.controller';
import { RecordBoundariesAttendanceExportsService } from './attendance-exports.service';

/**
 * Feature 31 attendance exports (FR-016). Reads the record-boundary attendance
 * tables (sessions, commits, commit marks, corrections) and never the legacy
 * attendance_records/attendance_entries tables. PrismaService is global.
 */
@Module({
  controllers: [RecordBoundariesAttendanceExportsController],
  providers: [RecordBoundariesAttendanceExportsService],
})
export class RecordBoundariesAttendanceExportsModule {}
