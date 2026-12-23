import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { PrismaService } from '../../prisma/prisma.service';
import { LmsApproverBindingsModule } from '../lms-approver-bindings.module';
import { LmsLifecycleApprovers } from '../lms-lifecycle-approvers';
import {
  LMS_ACCESS_ADMISSION,
  REFUSE_ACCESS_ADMISSION,
  type AccessAdmissionPort,
} from './access-governance';
import { LmsAccessDraftService } from './access-draft.service';
import { LmsAccessDraftsController } from './lms-access-drafts.controller';
import { LmsAccessDecisionReadsController } from './lms-access-decision-reads.controller';
import { LmsAccessPolicyReadsController } from './lms-access-policy-reads.controller';
import { LmsAccessReads } from './lms-access-reads.service';
import { LmsAccessController } from './lms-access.controller';
import { LmsAccessPolicyService } from './access-policy.service';
import { LmsGuardianGrantService } from './guardian-grant.service';
import { LmsAccommodationGrantService } from './accommodation-grant.service';
import { LmsChannelAuthorizationService } from './channel-authorization.service';

@Module({
  imports: [PrismaModule, LmsApproverBindingsModule],
  controllers: [
    LmsAccessController,
    LmsAccessDraftsController,
    LmsAccessPolicyReadsController,
    LmsAccessDecisionReadsController,
  ],
  providers: [
    { provide: LMS_ACCESS_ADMISSION, useValue: REFUSE_ACCESS_ADMISSION },
    ...[
      LmsAccessPolicyService,
      LmsGuardianGrantService,
      LmsAccommodationGrantService,
    ].map((service) => ({
      provide: service,
      inject: [PrismaService, LmsLifecycleApprovers, LMS_ACCESS_ADMISSION],
      useFactory: (
        prisma: PrismaService,
        approvers: LmsLifecycleApprovers,
        admission: AccessAdmissionPort,
      ) => new service(prisma, approvers, admission),
    })),
    {
      provide: LmsAccessDraftService,
      inject: [PrismaService, LMS_ACCESS_ADMISSION],
      useFactory: (prisma: PrismaService, admission: AccessAdmissionPort) =>
        new LmsAccessDraftService(prisma, admission),
    },
    LmsAccessReads,
    LmsChannelAuthorizationService,
  ],
  exports: [
    LmsAccessPolicyService,
    LmsGuardianGrantService,
    LmsAccommodationGrantService,
    LmsChannelAuthorizationService,
  ],
})
export class LmsAccessGrantsModule {}
