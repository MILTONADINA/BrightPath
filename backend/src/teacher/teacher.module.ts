import { Module } from '@nestjs/common';
import { TeacherController } from './teacher.controller';
import { TeacherClassesController } from './teacher-classes.controller';
import { TeacherAssessmentsController } from './teacher-assessments.controller';
import { TeacherGradesController } from './teacher-grades.controller';
import { TeacherAnalyticsController } from './teacher-analytics.controller';
import { TeacherHomeworkController } from './teacher-homework.controller';
import { TeacherActivityController } from './teacher-activity.controller';
import { TeacherStatsController } from './teacher-stats.controller';
import { TeacherActivityService } from './teacher-activity.service';
import { TeacherStatsService } from './teacher-stats.service';
import { TeacherService } from './teacher.service';
import { TeacherClassesService } from './teacher-classes.service';
import { TeacherAssessmentsService } from './teacher-assessments.service';
import { TeacherLmsService } from './teacher-lms.service';
import { TeacherGradesService } from './teacher-grades.service';
import { TeacherGradesReadsService } from './teacher-grades-reads.service';
import { TeacherStudentsService } from './teacher-students.service';
import { TeacherParentsService } from './teacher-parents.service';
import { GradesOwnershipService } from '../grades/grades-ownership.service';
import { GradesTeacherResolverService } from '../grades/grades-teacher-resolver.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    TeacherController,
    TeacherClassesController,
    TeacherAssessmentsController,
    TeacherGradesController,
    TeacherAnalyticsController,
    TeacherHomeworkController,
    TeacherActivityController,
    TeacherStatsController,
  ],
  providers: [
    TeacherService,
    TeacherActivityService,
    TeacherStatsService,
    TeacherClassesService,
    TeacherAssessmentsService,
    TeacherLmsService,
    TeacherGradesService,
    TeacherGradesReadsService,
    TeacherStudentsService,
    TeacherParentsService,
    GradesOwnershipService,
    GradesTeacherResolverService,
  ],
})
export class TeacherModule {}
