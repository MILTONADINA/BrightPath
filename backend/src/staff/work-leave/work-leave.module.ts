import { Module } from '@nestjs/common';
import { WORK_LEAVE_GRANTS } from '../../common/capabilities/work-and-leave.capabilities';
import { StoredWorkLeaveGrantSource } from './work-leave-stored-grants';
import {
  UNCONFIGURED_WORK_LEAVE_PORTS,
  WORK_LEAVE_PORTS,
} from './work-leave-ports';
import { WorkLeaveDepsProvider } from './work-leave-deps.provider';
import { WorkLeaveTermsController } from './work-leave-terms.controller';
import { WorkLeaveTimeController } from './work-leave-time.controller';
import { WorkLeaveTimesheetController } from './work-leave-timesheet.controller';
import { WorkLeaveLeaveRequestsController } from './work-leave-leave-requests.controller';
import { WorkLeaveLeaveAdminController } from './work-leave-leave-admin.controller';
import { WorkLeaveAssessmentController } from './work-leave-assessment.controller';
import { LeaveController } from '../leave/leave.controller';

/**
 * BPA-WORK-AND-LEAVE (feature 43). Only the two leave capabilities are read
 * from stored school grants; every external fact port is unconfigured, so a
 * decision refuses until a conflict adapter exists. The whole feature is also
 * absent from FIRST_SCHOOL_PORTAL_V1 (ReleaseAdmissionGuard).
 */
@Module({
  controllers: [
    // The re-pointed /staff/leave request, decision, cancel and balance routes.
    LeaveController,
    WorkLeaveTermsController,
    WorkLeaveTimeController,
    WorkLeaveTimesheetController,
    WorkLeaveLeaveRequestsController,
    WorkLeaveLeaveAdminController,
    WorkLeaveAssessmentController,
  ],
  providers: [
    WorkLeaveDepsProvider,
    { provide: WORK_LEAVE_GRANTS, useClass: StoredWorkLeaveGrantSource },
    { provide: WORK_LEAVE_PORTS, useValue: UNCONFIGURED_WORK_LEAVE_PORTS },
  ],
})
export class WorkLeaveModule {}
