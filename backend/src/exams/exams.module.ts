import { Module } from '@nestjs/common';
import { ExamsService } from './exams.service';
import { ExamsSessionsService } from './exams-sessions.service';
import { ExamsSeatingService } from './exams-seating.service';
import { ExamsReportsService } from './exams-reports.service';
import { ExamsCompletenessService } from './exams-completeness.service';
import { ExamsPdfService } from './exams-pdf.service';
import { ExamsController } from './exams.controller';
import { ExamsSessionsController } from './exams-sessions.controller';
import { ExamsCompletenessController } from './exams-completeness.controller';
import { ExamsOperationsController } from './exams-operations.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    ExamsController,
    ExamsSessionsController,
    ExamsCompletenessController,
    ExamsOperationsController,
  ],
  providers: [
    ExamsService,
    ExamsSessionsService,
    ExamsSeatingService,
    ExamsReportsService,
    ExamsCompletenessService,
    ExamsPdfService,
  ],
})
export class ExamsModule {}
