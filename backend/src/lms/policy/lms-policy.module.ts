import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { LmsApproverBindingsModule } from '../lms-approver-bindings.module';
import { LmsLifecycleApprovers } from '../lms-lifecycle-approvers';
import { governanceReservationPolicy } from '../lms-reservation-policy';
import {
  LMS_POLICY_ADMISSION,
  LMS_POLICY_APPROVERS,
  LMS_POLICY_SOURCE,
  LMS_POLICY_STORAGE,
} from './lms-policy.contract';
import { LMS_POLICY_STORE } from './lms-policy-store.port';
import { LmsPolicyStore } from './lms-policy-store.service';
import { LmsPolicyService } from './lms-policy.service';
import { LmsPolicyController } from './lms-policy.controller';
import { LmsPolicyReads } from './lms-policy-reads.service';
import { LmsPolicyApproverGuard } from './drafts/lms-policy-approver.guard';
import {
  LmsDraftSource,
  LmsNominationAdmission,
} from './drafts/lms-policy-bindings';
import { LmsPolicyDrafts } from './drafts/lms-policy-drafts.service';
import { LmsPolicyDraftsController } from './drafts/lms-policy-drafts.controller';
import { ApproverGrantsModule } from '../../approver-grants/approver-grants.module';

/**
 * The source is the lane's stored drafts; the admission is the live nomination.
 * The capability profile needs the signed release profile and stays unbound.
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule, LmsApproverBindingsModule],
  controllers: [LmsPolicyController, LmsPolicyDraftsController],
  providers: [
    LmsPolicyService,
    LmsPolicyReads,
    { provide: LMS_POLICY_STORE, useClass: LmsPolicyStore },
    LmsPolicyDrafts,
    LmsPolicyApproverGuard,
    { provide: LMS_POLICY_ADMISSION, useClass: LmsNominationAdmission },
    { provide: LMS_POLICY_SOURCE, useClass: LmsDraftSource },
    { provide: LMS_POLICY_APPROVERS, useExisting: LmsLifecycleApprovers },
    { provide: LMS_POLICY_STORAGE, useValue: governanceReservationPolicy },
  ],
  exports: [LmsPolicyService],
})
export class LmsPolicyModule {}
