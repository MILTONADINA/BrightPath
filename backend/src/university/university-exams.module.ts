import { Module } from '@nestjs/common';
import { UniversityExamsController } from './university-exams.controller';
import { UniversityExamVenuesController } from './university-exam-venues.controller';
import { UniversityExamPeriodLifecycleController } from './university-exam-period-lifecycle.controller';
import { UniversityExamDecisionsController } from './university-exam-decisions.controller';
import { UniversityExamsService } from './university-exams.service';
import { UniversityExamVenuesService } from './university-exam-venues.service';
import { UniversityExamPeriodLifecycleService } from './university-exam-period-lifecycle.service';
import { UniversityExamDecisionsService } from './university-exam-decisions.service';
import { PrismaModule } from '../prisma/prisma.module';

/**
 * UniversityExamsModule — tertiary exam periods, registrations, timetable,
 * venues and invigilators (routes under /university/exams/*). Kept separate
 * from the dashboard-heavy UniversityModule to stay within file-size limits.
 */
@Module({
  imports: [PrismaModule],
  controllers: [
    UniversityExamsController,
    UniversityExamVenuesController,
    UniversityExamPeriodLifecycleController,
    UniversityExamDecisionsController,
  ],
  providers: [
    UniversityExamsService,
    UniversityExamVenuesService,
    UniversityExamPeriodLifecycleService,
    UniversityExamDecisionsService,
  ],
})
export class UniversityExamsModule {}
