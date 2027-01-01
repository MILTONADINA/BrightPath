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
import { AttendanceCorrectionScreenController } from './attendance-correction-screen.controller';
import { AttendanceCorrectionApprovalController } from './attendance-correction-approval.controller';
import { AttendanceCorrectionPickerService } from './attendance-correction-picker.service';
import { AttendanceCorrectionReadService } from './attendance-correction-read.service';
import { AttendanceCorrectionRequestService } from './attendance-correction-request.service';
import { AttendanceCorrectionDecisionService } from './attendance-correction-decision.service';
import { AttendanceRegisterCorrectionController } from './attendance-register-correction.controller';
import { AttendanceRegisterCorrectionService } from './attendance-register-correction.service';

@Module({
  providers: [
    AttendanceService,
    AttendanceRecordsService,
    AttendanceBulkService,
    AttendanceMarkService,
    AttendanceStatsService,
    AttendanceTrendsService,
    AttendanceSessionsService,
    AttendanceMarkableClassesService,
    AttendanceRegisterCorrectionService,
    AttendanceCorrectionPickerService,
    AttendanceCorrectionReadService,
    AttendanceCorrectionRequestService,
    AttendanceCorrectionDecisionService,
  ],
  controllers: [
    AttendanceController,
    AttendanceWriteController,
    AttendanceStatsController,
    AttendanceSessionsController,
    AttendanceMarkableClassesController,
    AttendanceRegisterCorrectionController,
    AttendanceCorrectionScreenController,
    AttendanceCorrectionApprovalController,
  ],
  exports: [AttendanceService],
})
export class AttendanceModule {}
