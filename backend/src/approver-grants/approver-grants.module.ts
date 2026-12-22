import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ApproverGrantsService } from './approver-grants.service';
import { NAMED_APPROVER, NamedApproverService } from './named-approver.service';

@Module({
  imports: [PrismaModule],
  providers: [
    ApproverGrantsService,
    NamedApproverService,
    { provide: NAMED_APPROVER, useExisting: NamedApproverService },
  ],
  exports: [ApproverGrantsService, NamedApproverService, NAMED_APPROVER],
})
export class ApproverGrantsModule {}
