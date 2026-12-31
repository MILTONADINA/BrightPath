import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../../approver-grants/approver-grants.module';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { COMM_SCHOOL_APPROVERS } from '../audiences/comm-approver.port';
import { COMM_CAPABILITY_GRANTS } from '../outbox/comm-capability-grants';
import { StoredCommCapabilityGrants } from '../outbox/comm-stored-grants';
import { CommQuietHoursDraftService } from './comm-quiet-hours-draft.service';
import { CommQuietHoursPolicyController } from './comm-quiet-hours-policy.controller';
import { CommQuietHoursReadService } from './comm-quiet-hours-read.service';
import { CommQuietHoursSignService } from './comm-quiet-hours-sign.service';

/**
 * The signer is a school-named approver (approver grants); drafting needs the
 * stored communication.dispatch school grant (feature 30 FR-073).
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [CommQuietHoursPolicyController],
  providers: [
    CommQuietHoursDraftService,
    CommQuietHoursSignService,
    CommQuietHoursReadService,
    { provide: COMM_CAPABILITY_GRANTS, useClass: StoredCommCapabilityGrants },
    { provide: COMM_SCHOOL_APPROVERS, useExisting: NamedApproverService },
  ],
})
export class CommQuietHoursPolicyModule {}
