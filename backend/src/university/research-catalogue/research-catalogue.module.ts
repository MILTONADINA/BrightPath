import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ACTIVE_RELEASE_PROFILE_PROVIDER } from '../../common/active-release-profile';
import { FamilyRouteAdmissionMiddleware } from '../../common/family-route-admission.middleware';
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
    ACTIVE_RELEASE_PROFILE_PROVIDER,
    FamilyRouteAdmissionMiddleware,
  ],
})
export class ResearchCatalogueModule implements NestModule {
  /** Feature 61 FR-003: BP-TERTIARY family admission, fail-closed. */
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(FamilyRouteAdmissionMiddleware)
      .forRoutes(ResearchCatalogueController);
  }
}
