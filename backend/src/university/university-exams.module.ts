import { Module } from '@nestjs/common';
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
  providers: [UniversityExamsService, UniversityExamVenuesService],
})
export class UniversityExamsModule {}
