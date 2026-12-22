import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import {
  COMM_CAPABILITY_GRANTS,
  DenyAllCommCapabilityGrants,
} from '../outbox/comm-capability-grants';
import {
  COMM_SCHOOL_APPROVERS,
  DenyAllCommSchoolApprovers,
} from './comm-approver.port';
import { CommAudienceDraftService } from './comm-audience-draft.service';
import { CommAudiencePublishService } from './comm-audience-publish.service';
import { CommAudienceReadService } from './comm-audience-read.service';
import { CommAudienceController } from './comm-audience.controller';

/** Both ports default to refusal; the grant owners bind them. */
@Module({
  imports: [PrismaModule],
  controllers: [CommAudienceController],
  providers: [
    CommAudienceDraftService,
    CommAudiencePublishService,
    CommAudienceReadService,
    { provide: COMM_CAPABILITY_GRANTS, useClass: DenyAllCommCapabilityGrants },
    { provide: COMM_SCHOOL_APPROVERS, useClass: DenyAllCommSchoolApprovers },
  ],
})
export class CommAudienceModule {}
