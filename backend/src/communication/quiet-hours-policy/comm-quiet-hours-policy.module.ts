import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../../approver-grants/approver-grants.module';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { COMM_SCHOOL_APPROVERS } from '../audiences/comm-approver.port';
import {
  COMM_CAPABILITY_GRANTS,
  DenyAllCommCapabilityGrants,
} from '../outbox/comm-capability-grants';
import { CommQuietHoursDraftService } from './comm-quiet-hours-draft.service';
import { CommQuietHoursPolicyController } from './comm-quiet-hours-policy.controller';
import { CommQuietHoursReadService } from './comm-quiet-hours-read.service';
import { CommQuietHoursSignService } from './comm-quiet-hours-sign.service';

/**
 * The signer is the approver-grants adapter; it refuses until its closed list
 * carries `communication.quiet_hours`. The capability port still refuses.
 */
@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [CommQuietHoursPolicyController],
  providers: [
    CommQuietHoursDraftService,
    CommQuietHoursSignService,
    CommQuietHoursReadService,
    { provide: COMM_CAPABILITY_GRANTS, useClass: DenyAllCommCapabilityGrants },
    { provide: COMM_SCHOOL_APPROVERS, useExisting: NamedApproverService },
  ],
})
export class CommQuietHoursPolicyModule {}
