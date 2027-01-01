import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../../approver-grants/approver-grants.module';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { COMM_CAPABILITY_GRANTS } from '../outbox/comm-capability-grants';
import { StoredCommCapabilityGrants } from '../outbox/comm-stored-grants';
import { COMM_SCHOOL_APPROVERS } from './comm-approver.port';
import { CommAudienceCandidatesService } from './comm-audience-candidates.service';
import { CommAudienceConversationsService } from './comm-audience-conversations.service';
import { CommAudienceDraftService } from './comm-audience-draft.service';
import { CommAudiencePublishService } from './comm-audience-publish.service';
import { CommAudienceReadService } from './comm-audience-read.service';
import { CommAudienceController } from './comm-audience.controller';
import { CommAudienceConversationsController } from './comm-audience-conversations.controller';

/**
 * The approver is a school-named approver (approver grants); drafting needs the
 * stored communication.dispatch school grant (feature 30 FR-073).
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [CommAudienceConversationsController, CommAudienceController],
  providers: [
    CommAudienceDraftService,
    CommAudiencePublishService,
    CommAudienceReadService,
    CommAudienceCandidatesService,
    CommAudienceConversationsService,
    { provide: COMM_CAPABILITY_GRANTS, useClass: StoredCommCapabilityGrants },
    { provide: COMM_SCHOOL_APPROVERS, useExisting: NamedApproverService },
  ],
})
export class CommAudienceModule {}
