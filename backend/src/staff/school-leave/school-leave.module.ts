import { Module } from '@nestjs/common';
import { WORK_LEAVE_GRANTS } from '../../common/capabilities/work-and-leave.capabilities';
import { StoredWorkLeaveGrantSource } from '../work-leave/work-leave-stored-grants';
import { SchoolLeaveDecisionService } from './school-leave-decision.service';
import { SchoolLeavePolicyController } from './school-leave-policy.controller';
import { SchoolLeavePolicyService } from './school-leave-policy.service';
import { SchoolLeaveRequestService } from './school-leave-request.service';
import { SchoolLeaveController } from './school-leave.controller';

/** J097: governed school leave. The /staff/leave prototypes stay contained. */
@Module({
  controllers: [SchoolLeavePolicyController, SchoolLeaveController],
  providers: [
    SchoolLeavePolicyService,
    SchoolLeaveRequestService,
    SchoolLeaveDecisionService,
    { provide: WORK_LEAVE_GRANTS, useClass: StoredWorkLeaveGrantSource },
  ],
})
export class SchoolLeaveModule {}
