import { Module } from '@nestjs/common';
import { EnrollmentsController } from './enrollments.controller';
import { EnrollmentsClassQueriesController } from './enrollments-class-queries.controller';
import { EnrollmentsBulkController } from './enrollments-bulk.controller';
import { EnrollmentsBatchWithdrawController } from './enrollments-batch-withdraw.controller';
import { EnrollmentsMutationsController } from './enrollments-mutations.controller';
import { EnrollmentsService } from './enrollments.service';
import { EnrollmentsQueryService } from './enrollments-query.service';
import { EnrollmentsListsService } from './enrollments-lists.service';
import { EnrollmentsMutationsService } from './enrollments-mutations.service';
import { EnrollmentsBulkService } from './enrollments-bulk.service';
import { EnrollmentsPromotionsService } from './enrollments-promotions.service';
import { StudentEnrollmentsCompatController } from './student-enrollments-compat.controller';
import { StudentEnrollmentsCompatService } from './student-enrollments-compat.service';
import { EnrolmentExitController } from './enrolment-exit.controller';
import { EnrolmentExitService } from './enrolment-exit.service';
import { EnrolmentExitCorrectionController } from './enrolment-exit-correction.controller';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  controllers: [
    EnrollmentsController,
    EnrollmentsClassQueriesController,
    EnrollmentsBulkController,
    EnrollmentsBatchWithdrawController,
    EnrollmentsMutationsController,
    StudentEnrollmentsCompatController,
    EnrolmentExitController,
    EnrolmentExitCorrectionController,
  ],
  providers: [
    EnrollmentsService,
    EnrollmentsQueryService,
    EnrollmentsListsService,
    EnrollmentsMutationsService,
    EnrollmentsBulkService,
    EnrollmentsPromotionsService,
    StudentEnrollmentsCompatService,
    EnrolmentExitService,
    PrismaService,
  ],
  exports: [EnrollmentsService],
})
export class EnrollmentsModule {}
