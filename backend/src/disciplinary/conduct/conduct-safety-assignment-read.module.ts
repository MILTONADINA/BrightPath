import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../../approver-grants/approver-grants.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { ConductAuthorityReadController } from './conduct-authority-read.controller';
import { ConductAuthorityReadService } from './conduct-authority-read.service';
import { ConductSafetyAssignmentReadController } from './conduct-safety-assignment-read.controller';
import { ConductSafetyAssignmentReadService } from './conduct-safety-assignment-read.service';

@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [
    ConductSafetyAssignmentReadController,
    ConductAuthorityReadController,
  ],
  providers: [ConductSafetyAssignmentReadService, ConductAuthorityReadService],
})
export class ConductSafetyAssignmentReadModule {}
