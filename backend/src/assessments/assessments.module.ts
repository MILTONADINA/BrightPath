import { Module } from '@nestjs/common';
import { AssessmentsController } from './assessments.controller';
import { AssessmentsReadController } from './assessments-read.controller';
import { AssessmentsService } from './assessments.service';
import { AssessmentsGradesService } from './assessments-grades.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [AssessmentsController, AssessmentsReadController],
  providers: [AssessmentsService, AssessmentsGradesService],
  exports: [AssessmentsService],
})
export class AssessmentsModule {}
