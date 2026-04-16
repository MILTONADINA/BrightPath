import { Module } from '@nestjs/common';
import { EnrollmentsController } from './enrollments.controller';
import { EnrollmentsService } from './enrollments.service';
import { EnrollmentsQueryService } from './enrollments-query.service';
import { EnrollmentsMutationsService } from './enrollments-mutations.service';
import { PrismaService } from '../prisma/prisma.service';

@Module({
  controllers: [EnrollmentsController],
  providers: [EnrollmentsService, EnrollmentsQueryService, EnrollmentsMutationsService, PrismaService],
  exports: [EnrollmentsService],
})
export class EnrollmentsModule {}
