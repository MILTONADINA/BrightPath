import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { PrismaService } from '../../prisma/prisma.service';
import { LmsApproverBindingsModule } from '../lms-approver-bindings.module';
import { LmsLifecycleApprovers } from '../lms-lifecycle-approvers';
import { REFUSE_ACCESS_ADMISSION } from './access-governance';
import { LmsAccessPolicyService } from './access-policy.service';
import { LmsGuardianGrantService } from './guardian-grant.service';
import { LmsAccommodationGrantService } from './accommodation-grant.service';
import { LmsChannelAuthorizationService } from './channel-authorization.service';

@Module({
  imports: [PrismaModule, LmsApproverBindingsModule],
  providers: [
    ...[
      LmsAccessPolicyService,
      LmsGuardianGrantService,
      LmsAccommodationGrantService,
    ].map((service) => ({
      provide: service,
      inject: [PrismaService, LmsLifecycleApprovers],
      useFactory: (prisma: PrismaService, approvers: LmsLifecycleApprovers) =>
        new service(prisma, approvers, REFUSE_ACCESS_ADMISSION),
    })),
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
