import { Module } from '@nestjs/common';
import { TeacherController } from './teacher.controller';
import { TeacherClassesController } from './teacher-classes.controller';
import { TeacherClassCountsController } from './teacher-class-counts.controller';
import { TeacherAssessmentsController } from './teacher-assessments.controller';
import { TeacherAssessmentReadsController } from './teacher-assessment-reads.controller';
import { TeacherGradesController } from './teacher-grades.controller';
import { TeacherAnalyticsController } from './teacher-analytics.controller';
import { TeacherParentsController } from './teacher-parents.controller';
import { TeacherDiscoveryController } from './teacher-discovery.controller';
import { TeacherHomeworkController } from './teacher-homework.controller';
import { TeacherActivityController } from './teacher-activity.controller';
import { TeacherStatsController } from './teacher-stats.controller';
import { TeacherLmsDashboardController } from './teacher-lms-dashboard.controller';
import { TeacherWidgetsController } from './teacher-widgets.controller';
import { TeacherInboxController } from './teacher-inbox.controller';
import { TeacherActivityService } from './teacher-activity.service';
import { TeacherStatsService } from './teacher-stats.service';
import { TeacherLmsDashboardService } from './teacher-lms-dashboard.service';
import { TeacherWidgetsService } from './teacher-widgets.service';
import { TeacherInboxService } from './teacher-inbox.service';
import { TeacherService } from './teacher.service';
import { TeacherClassesService } from './teacher-classes.service';
import { TeacherClassCountsService } from './teacher-class-counts.service';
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
    TeacherClassCountsController,
    TeacherAssessmentsController,
    TeacherAssessmentReadsController,
    TeacherGradesController,
    TeacherAnalyticsController,
    TeacherParentsController,
    TeacherDiscoveryController,
    TeacherHomeworkController,
    TeacherActivityController,
    TeacherStatsController,
    TeacherLmsDashboardController,
    TeacherWidgetsController,
    TeacherInboxController,
  ],
  providers: [
    TeacherService,
    TeacherActivityService,
    TeacherStatsService,
    TeacherClassesService,
    TeacherClassCountsService,
    TeacherAssessmentsService,
    TeacherLmsService,
    TeacherGradesService,
    TeacherGradesReadsService,
    TeacherStudentsService,
    TeacherParentsService,
    GradesOwnershipService,
    GradesTeacherResolverService,
    TeacherLmsDashboardService,
    TeacherWidgetsService,
    TeacherInboxService,
  ],
})
export class TeacherModule {}
