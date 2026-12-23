import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import {
  ResearchCatalogueApproverPort,
  UnboundResearchCatalogueApprover,
} from './research-catalogue-approver.port';
import { ResearchCatalogueController } from './research-catalogue.controller';
import { ResearchCatalogueService } from './research-catalogue.service';

@Module({
  imports: [PrismaModule],
  controllers: [ResearchCatalogueController],
  providers: [
    ResearchCatalogueService,
    {
      provide: ResearchCatalogueApproverPort,
      useClass: UnboundResearchCatalogueApprover,
    },
  ],
})
export class ResearchCatalogueModule {}
