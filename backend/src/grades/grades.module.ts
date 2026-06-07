import { Module } from '@nestjs/common';
import { GradesService } from './grades.service';
import { GradesCrudService } from './grades-crud.service';
import { GradesReadsService } from './grades-reads.service';
import { GradesTranscriptService } from './grades-transcript.service';
import { GradesUpsertService } from './grades-upsert.service';
import { GradesAssessmentsService } from './grades-assessments.service';
import { GradesAssessmentDetailService } from './grades-assessment-detail.service';
import { GradesAssessmentsWorkflowService } from './grades-assessments-workflow.service';
import { GradesReportsService } from './grades-reports.service';
import { GradesGradingService } from './grades-grading.service';
import { GradesStudentReportService } from './grades-student-report.service';
import { GradesOwnershipService } from './grades-ownership.service';
import { GradesController } from './grades.controller';
import { GradesReadController } from './grades-read.controller';
import { GradesStudentReportController } from './grades-student-report.controller';
import { GradesWorkflowController } from './grades-workflow.controller';
import { GradesReportsController } from './grades-reports.controller';
import { GradesVerificationController } from './grades-verification.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { AssessmentsController } from './assessments/assessments.controller';
import { RubricsController } from './rubrics.controller';
import { RubricsService } from './rubrics.service';

@Module({
  imports: [PrismaModule],
  controllers: [
    GradesController,
    GradesReadController,
    GradesStudentReportController,
    GradesWorkflowController,
    GradesReportsController,
    GradesVerificationController,
    AssessmentsController,
    RubricsController,
  ],
  providers: [
    GradesService,
    GradesCrudService,
    GradesReadsService,
    GradesStudentReportService,
    GradesOwnershipService,
    GradesTranscriptService,
    GradesUpsertService,
    GradesAssessmentsService,
    GradesAssessmentDetailService,
    GradesAssessmentsWorkflowService,
    GradesReportsService,
    GradesGradingService,
    RubricsService,
  ],
  exports: [GradesService],
})
export class GradesModule {}
