import { Module } from '@nestjs/common';
import { TeacherController } from './teacher.controller';
import { TeacherClassesController } from './teacher-classes.controller';
import { TeacherAssessmentsController } from './teacher-assessments.controller';
import { TeacherGradesController } from './teacher-grades.controller';
import { TeacherAnalyticsController } from './teacher-analytics.controller';
import { TeacherService } from './teacher.service';
import { TeacherClassesService } from './teacher-classes.service';
import { TeacherAssessmentsService } from './teacher-assessments.service';
import { TeacherLmsService } from './teacher-lms.service';
import { TeacherGradesService } from './teacher-grades.service';
import { TeacherStudentsService } from './teacher-students.service';
import { TeacherParentsService } from './teacher-parents.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    TeacherController,
    TeacherClassesController,
    TeacherAssessmentsController,
    TeacherGradesController,
    TeacherAnalyticsController,
  ],
  providers: [
    TeacherService,
    TeacherClassesService,
    TeacherAssessmentsService,
    TeacherLmsService,
    TeacherGradesService,
    TeacherStudentsService,
    TeacherParentsService,
  ],
})
export class TeacherModule {}
