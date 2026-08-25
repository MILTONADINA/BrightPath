import { Injectable } from '@nestjs/common';
import { AttendanceBulkService } from './attendance-bulk.service';
import { AttendanceMarkService } from './attendance-mark.service';
import { AttendanceRecordsService } from './attendance-records.service';
import { AttendanceServiceDelegates } from './attendance-service-delegates.helper';
import { AttendanceSessionsService } from './attendance-sessions.service';
import { AttendanceStatsService } from './attendance-stats.service';
import { AttendanceTrendsService } from './attendance-trends.service';

@Injectable()
export class AttendanceService extends AttendanceServiceDelegates {
  constructor(
    recordsSvc: AttendanceRecordsService,
    bulkSvc: AttendanceBulkService,
    markSvc: AttendanceMarkService,
    statsSvc: AttendanceStatsService,
    trendsSvc: AttendanceTrendsService,
    sessionsSvc: AttendanceSessionsService,
  ) {
    super(recordsSvc, bulkSvc, markSvc, statsSvc, trendsSvc, sessionsSvc);
  }
}
