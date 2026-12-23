import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { PrismaModule } from '../prisma/prisma.module';
import {
  LmsLifecycleApprovers,
  LmsLifecycleEvidenceAuthority,
} from './lms-lifecycle-approvers';
import { LmsLifecycleScope } from './lms-lifecycle-scope.service';

@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  providers: [
    LmsLifecycleApprovers,
    LmsLifecycleEvidenceAuthority,
    LmsLifecycleScope,
  ],
  exports: [
    LmsLifecycleApprovers,
    LmsLifecycleEvidenceAuthority,
    LmsLifecycleScope,
  ],
})
export class LmsApproverBindingsModule {}
