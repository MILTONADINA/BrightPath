import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import {
  COMM_SCHOOL_APPROVERS,
  DenyAllCommSchoolApprovers,
} from '../audiences/comm-approver.port';
import {
  COMM_CAPABILITY_GRANTS,
  DenyAllCommCapabilityGrants,
} from '../outbox/comm-capability-grants';
import { CommQuietHoursDraftService } from './comm-quiet-hours-draft.service';
import { CommQuietHoursPolicyController } from './comm-quiet-hours-policy.controller';
import { CommQuietHoursReadService } from './comm-quiet-hours-read.service';
import { CommQuietHoursSignService } from './comm-quiet-hours-sign.service';

/** Both ports default to refusal; the grant owners bind them. */
@Module({
  imports: [PrismaModule],
  controllers: [CommQuietHoursPolicyController],
  providers: [
    CommQuietHoursDraftService,
    CommQuietHoursSignService,
    CommQuietHoursReadService,
    { provide: COMM_CAPABILITY_GRANTS, useClass: DenyAllCommCapabilityGrants },
    { provide: COMM_SCHOOL_APPROVERS, useClass: DenyAllCommSchoolApprovers },
  ],
})
export class CommQuietHoursPolicyModule {}
