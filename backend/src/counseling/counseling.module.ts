import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { CounselingController } from './counseling.controller';
import { CounselingQueriesController } from './counseling-queries.controller';
import { CounselingActionsController } from './counseling-actions.controller';
import { WelfareRecordsController } from './welfare-records.controller';
import { CounselingSessionsService } from './counseling-sessions.service';
import { CounselingSessionActionsService } from './counseling-session-actions.service';
import { WelfareRecordsService } from './welfare-records.service';
import { CounselingCaseNotesController } from './counseling-case-notes.controller';
import { CounselingCaseNotesService } from './counseling-case-notes.service';
import { CounselingCapabilityService } from './counseling-capability.service';

@Module({
  imports: [PrismaModule],
  controllers: [
    CounselingController,
    CounselingQueriesController,
    CounselingActionsController,
    WelfareRecordsController,
    CounselingCaseNotesController,
  ],
  providers: [
    CounselingSessionsService,
    CounselingSessionActionsService,
    WelfareRecordsService,
    CounselingCaseNotesService,
    CounselingCapabilityService,
  ],
  exports: [
    CounselingSessionsService,
    CounselingSessionActionsService,
    WelfareRecordsService,
  ],
})
export class CounselingModule {}
