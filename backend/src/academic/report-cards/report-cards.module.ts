import { Module } from '@nestjs/common';
import { ReportCardsService } from './report-cards.service';
import { ReportCardsPdfService } from './report-cards-pdf.service';
import { ReportCardsController } from './report-cards.controller';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [ReportCardsController],
  providers: [ReportCardsService, ReportCardsPdfService],
  exports: [ReportCardsService],
})
export class ReportCardsModule {}
