import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import {
  LmsLifecycleApprovers,
  LmsLifecycleEvidenceAuthority,
} from './lms-lifecycle-approvers';

@Module({
  imports: [ApproverGrantsModule],
  providers: [LmsLifecycleApprovers, LmsLifecycleEvidenceAuthority],
  exports: [LmsLifecycleApprovers, LmsLifecycleEvidenceAuthority],
})
export class LmsApproverBindingsModule {}
