import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { FamilyRouteAdmissionMiddleware } from '../common/family-route-admission.middleware';
import { ACTIVE_RELEASE_PROFILE_PROVIDER } from '../common/active-release-profile';
import { UniversityController } from './university.controller';
import { UniversityFacultyController } from './university-faculty.controller';
import { UniversityFacultyDirectoryController } from './university-faculty-directory.controller';
import { UniversityDepartmentsController } from './university-departments.controller';
import { UniversityDashboardController } from './university-dashboard.controller';
import { UniversityDVCPendingController } from './university-dvc-pending.controller';
import { UniversityChairController } from './university-chair.controller';
import { UniversityChairSectionsController } from './university-chair-sections.controller';
import { UniversityCoursesReadController } from './university-courses-read.controller';
import { UniversityWriteController } from './university-write.controller';
import { UniversityRegistrarController } from './university-registrar.controller';
import { UniversityExamInvigilatorsReadController } from './university-exam-invigilators-read.controller';
import { UniversityStructurePagesController } from './university-structure-pages.controller';
import { UniversityExamInvigilatorsReadService } from './university-exam-invigilators-read.service';
import { UniversityService } from './university.service';
import { UniversityChairSectionsService } from './university-chair-sections.service';
import { UniversityCoursesReadService } from './university-courses-read.service';
import { UniversityWriteService } from './university-write.service';
import { UniversityFacultyService } from './university-faculty.service';
import { UniversityFacultyCreateService } from './university-faculty-create.service';
import { UniversityDepartmentsService } from './university-departments.service';
import { UniversityDepartmentsMutationsService } from './university-departments-mutations.service';
import { UniversityDashboardService } from './university-dashboard.service';
import { UniversityRegistrarDashboardService } from './university-registrar-dashboard.service';
import { UniversityStructurePagesService } from './university-structure-pages.service';
import { PrismaModule } from '../prisma/prisma.module';

const UNIVERSITY_CONTROLLERS = [
  UniversityController,
  UniversityFacultyController,
  UniversityFacultyDirectoryController,
  UniversityDepartmentsController,
  UniversityDashboardController,
  UniversityDVCPendingController,
  UniversityChairController,
  UniversityChairSectionsController,
  UniversityCoursesReadController,
  UniversityWriteController,
  UniversityRegistrarController,
  UniversityExamInvigilatorsReadController,
  UniversityStructurePagesController,
];

@Module({
  imports: [PrismaModule],
  controllers: UNIVERSITY_CONTROLLERS,
  providers: [
    UniversityService,
    UniversityChairSectionsService,
    UniversityCoursesReadService,
    UniversityWriteService,
    UniversityFacultyService,
    UniversityFacultyCreateService,
    UniversityDepartmentsService,
    UniversityDepartmentsMutationsService,
    UniversityDashboardService,
    UniversityRegistrarDashboardService,
    UniversityExamInvigilatorsReadService,
    UniversityStructurePagesService,
    ACTIVE_RELEASE_PROFILE_PROVIDER,
    FamilyRouteAdmissionMiddleware,
  ],
  exports: [UniversityService],
})
export class UniversityModule implements NestModule {
  /** Feature 61 FR-003 / US-61.1: BP-TERTIARY family admission, every route and method, fail-closed. */
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(FamilyRouteAdmissionMiddleware).forRoutes(...UNIVERSITY_CONTROLLERS);
  }
}
