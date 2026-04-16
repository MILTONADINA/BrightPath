import { Module } from '@nestjs/common';
import { TvetController } from './tvet.controller';
import { TvetService } from './tvet.service';
import { TvetCompetencyService } from './tvet-competency.service';
import { TvetAttachmentsService } from './tvet-attachments.service';
import { TvetIndustryService } from './tvet-industry.service';
import { TvetStatsService } from './tvet-stats.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [TvetController],
  providers: [TvetService, TvetCompetencyService, TvetAttachmentsService, TvetIndustryService, TvetStatsService],
  exports: [TvetService],
})
export class TvetModule {}
