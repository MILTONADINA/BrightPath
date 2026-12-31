import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../../approver-grants/approver-grants.module';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { PrismaModule } from '../../prisma/prisma.module';
import {
  COMM_CAPABILITY_GRANTS,
  DenyAllCommCapabilityGrants,
} from '../outbox/comm-capability-grants';
import { COMM_SCHOOL_APPROVERS } from './comm-approver.port';
import { CommAudienceDraftService } from './comm-audience-draft.service';
import { CommAudiencePublishService } from './comm-audience-publish.service';
import { CommAudienceReadService } from './comm-audience-read.service';
import { CommAudienceController } from './comm-audience.controller';

/**
 * The approver is the approver-grants adapter; it refuses until its closed
 * list carries `communication.audience`. The capability port still refuses.
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [CommAudienceController],
  providers: [
    CommAudienceDraftService,
    CommAudiencePublishService,
    CommAudienceReadService,
    { provide: COMM_CAPABILITY_GRANTS, useClass: DenyAllCommCapabilityGrants },
    { provide: COMM_SCHOOL_APPROVERS, useExisting: NamedApproverService },
  ],
})
export class CommAudienceModule {}
