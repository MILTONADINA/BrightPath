import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { FamilyRouteAdmissionMiddleware } from '../common/family-route-admission.middleware';
import { ACTIVE_RELEASE_PROFILE_PROVIDER } from '../common/active-release-profile';
import { UniversityExamsController } from './university-exams.controller';
import { UniversityExamVenuesController } from './university-exam-venues.controller';
import { UniversityExamsService } from './university-exams.service';
import { UniversityExamVenuesService } from './university-exam-venues.service';
import { PrismaModule } from '../prisma/prisma.module';

/**
 * UniversityExamsModule — tertiary exam periods, registrations, timetable,
 * venues and invigilators (routes under /university/exams/*). Kept separate
 * from the dashboard-heavy UniversityModule to stay within file-size limits.
 */
@Module({
  imports: [PrismaModule],
  controllers: [UniversityExamsController, UniversityExamVenuesController],
  providers: [
    UniversityExamsService,
    UniversityExamVenuesService,
    ACTIVE_RELEASE_PROFILE_PROVIDER,
    FamilyRouteAdmissionMiddleware,
  ],
})
export class UniversityExamsModule implements NestModule {
  /** Feature 61 FR-003 / US-61.1: BP-TERTIARY family admission, every route and method, fail-closed. */
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(FamilyRouteAdmissionMiddleware).forRoutes(UniversityExamsController, UniversityExamVenuesController);
  }
}
