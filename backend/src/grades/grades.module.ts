import { Module } from '@nestjs/common';
import { GradesService } from './grades.service';
import { GradesController } from './grades.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { AssessmentsController } from './assessments/assessments.controller';

@Module({
  imports: [PrismaModule],
  controllers: [GradesController, AssessmentsController],
  providers: [GradesService],
  exports: [GradesService],
})
export class GradesModule {}
