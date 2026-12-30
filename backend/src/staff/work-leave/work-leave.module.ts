import { Module } from '@nestjs/common';
import {
  DENY_ALL_WORK_LEAVE_GRANTS,
  WORK_LEAVE_GRANTS,
} from '../../common/capabilities/work-and-leave.capabilities';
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
import { WorkLeaveCaptureSettingsController } from './work-leave-capture-settings.controller';

/**
 * BPA-WORK-AND-LEAVE (feature 43). Grants are deny-by-default and every
 * external fact port is unconfigured, so no operation has a success path until
 * an approved grant source and adapters replace these providers. The whole
 * feature is also absent from FIRST_SCHOOL_PORTAL_V1 (ReleaseAdmissionGuard).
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
    // J172: admitted by its own stored named grant, not by WORK_LEAVE_GRANTS.
    WorkLeaveCaptureSettingsController,
  ],
  providers: [
    WorkLeaveDepsProvider,
    { provide: WORK_LEAVE_GRANTS, useValue: DENY_ALL_WORK_LEAVE_GRANTS },
    { provide: WORK_LEAVE_PORTS, useValue: UNCONFIGURED_WORK_LEAVE_PORTS },
  ],
})
export class WorkLeaveModule {}
