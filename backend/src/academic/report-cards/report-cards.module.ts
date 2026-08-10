import { Module } from '@nestjs/common';
import { ReportCardsService } from './report-cards.service';
import { ReportCardsPdfService } from './report-cards-pdf.service';
import { ReportCardsController } from './report-cards.controller';
import { PrismaModule } from '../../prisma/prisma.module';
import { EntitlementsModule } from '../../entitlements/entitlements.module';

@Module({
  imports: [PrismaModule, EntitlementsModule],
  controllers: [ReportCardsController],
  providers: [ReportCardsService, ReportCardsPdfService],
  exports: [ReportCardsService],
})
export class ReportCardsModule {}
