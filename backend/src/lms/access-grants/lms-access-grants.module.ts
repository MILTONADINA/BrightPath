import { Module } from '@nestjs/common';
import { ApproverGrantsModule } from '../../approver-grants/approver-grants.module';
import { PrismaModule } from '../../prisma/prisma.module';
import { LmsAccessDecisions } from './access-decisions.service';
import { LmsAccessGuard } from './access-guard';
import { LmsAccessController } from './lms-access.controller';

@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [LmsAccessController],
  providers: [LmsAccessGuard, LmsAccessDecisions],
})
export class LmsAccessGrantsModule {}
