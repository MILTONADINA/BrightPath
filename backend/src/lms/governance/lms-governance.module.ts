import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { LmsApproverBindingsModule } from '../lms-approver-bindings.module';
import { LmsLifecycleApprovers } from '../lms-lifecycle-approvers';
import { governanceReservationPolicy } from '../lms-reservation-policy';
import {
  LMS_GOVERNANCE_ADMISSION,
  LMS_GOVERNANCE_APPROVERS,
  LMS_GOVERNANCE_SOURCE,
  LMS_GOVERNANCE_STORAGE,
} from './lms-governance.contract';
import { LMS_GOVERNANCE_STORE } from './lms-governance-store.port';
import { LmsGovernanceStore } from './lms-governance-store.service';
import { LmsGovernanceService } from './lms-governance.service';
import { LmsGovernanceController } from './lms-governance.controller';
import { LmsGovernanceReads } from './lms-governance-reads.service';
import { LmsGovernanceApproverGuard } from './drafts/lms-governance-approver.guard';
import {
  LmsDraftSource,
  LmsNominationAdmission,
} from './drafts/lms-governance-bindings';
import { LmsGovernanceDrafts } from './drafts/lms-governance-drafts.service';
import { LmsGovernanceDraftsController } from './drafts/lms-governance-drafts.controller';
import { ApproverGrantsModule } from '../../approver-grants/approver-grants.module';

/**
 * The source is the lane's stored drafts; the admission is the live nomination.
 * The capability profile needs the signed release profile and stays unbound.
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule, LmsApproverBindingsModule],
  controllers: [LmsGovernanceController, LmsGovernanceDraftsController],
  providers: [
    LmsGovernanceService,
    LmsGovernanceReads,
    { provide: LMS_GOVERNANCE_STORE, useClass: LmsGovernanceStore },
    LmsGovernanceDrafts,
    LmsGovernanceApproverGuard,
    { provide: LMS_GOVERNANCE_ADMISSION, useClass: LmsNominationAdmission },
    { provide: LMS_GOVERNANCE_SOURCE, useClass: LmsDraftSource },
    { provide: LMS_GOVERNANCE_APPROVERS, useExisting: LmsLifecycleApprovers },
    { provide: LMS_GOVERNANCE_STORAGE, useValue: governanceReservationPolicy },
  ],
  exports: [LmsGovernanceService],
})
export class LmsGovernanceModule {}
