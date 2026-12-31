import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ApproverGrantsModule } from '../../approver-grants/approver-grants.module';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { ACTIVE_RELEASE_PROFILE_PROVIDER } from '../../common/active-release-profile';
import { FamilyRouteAdmissionMiddleware } from '../../common/family-route-admission.middleware';
import { PrismaModule } from '../../prisma/prisma.module';
import { ResearchCatalogueApproverPort } from './research-catalogue-approver.port';
import { ResearchCatalogueController } from './research-catalogue.controller';
import { ResearchCatalogueService } from './research-catalogue.service';

@Module({
  imports: [PrismaModule, ApproverGrantsModule],
  controllers: [ResearchCatalogueController],
  providers: [
    ResearchCatalogueService,
    {
      provide: ResearchCatalogueApproverPort,
      useExisting: NamedApproverService,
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
