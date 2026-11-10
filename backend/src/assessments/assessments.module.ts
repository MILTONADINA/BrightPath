import { Module } from '@nestjs/common';
import { AssessmentsController } from './assessments.controller';
import { AssessmentsReadController } from './assessments-read.controller';
import { AssessmentsService } from './assessments.service';
import { AssessmentsGradesService } from './assessments-grades.service';
import { PrismaModule } from '../prisma/prisma.module';
import { LmsQuizJourneyModule } from './lms-quiz-journey.module';

@Module({
  imports: [PrismaModule, LmsQuizJourneyModule],
  controllers: [AssessmentsController, AssessmentsReadController],
  providers: [AssessmentsService, AssessmentsGradesService],
  exports: [AssessmentsService],
})
export class AssessmentsModule {}
