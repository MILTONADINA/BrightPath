import { Module } from '@nestjs/common';
import { TvetController } from './tvet.controller';
import { TvetAttachmentsController } from './tvet-attachments.controller';
import { TvetLogbookController } from './tvet-logbook.controller';
import { TvetIndustryController } from './tvet-industry.controller';
import { TvetService } from './tvet.service';
import { TvetCompetencyService } from './tvet-competency.service';
import { TvetAttachmentsService } from './tvet-attachments.service';
import { TvetIndustryService } from './tvet-industry.service';
import { TvetStatsService } from './tvet-stats.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    TvetController,
    TvetAttachmentsController,
    TvetLogbookController,
    TvetIndustryController,
  ],
  providers: [
    TvetService,
    TvetCompetencyService,
    TvetAttachmentsService,
    TvetIndustryService,
    TvetStatsService,
  ],
  exports: [TvetService],
})
export class TvetModule {}
