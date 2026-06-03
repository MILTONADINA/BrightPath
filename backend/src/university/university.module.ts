import { Module } from '@nestjs/common';
import { UniversityController } from './university.controller';
import { UniversityFacultyController } from './university-faculty.controller';
import { UniversityDepartmentsController } from './university-departments.controller';
import { UniversityDashboardController } from './university-dashboard.controller';
import { UniversityChairController } from './university-chair.controller';
import { UniversityRegistrarController } from './university-registrar.controller';
import { UniversityService } from './university.service';
import { UniversityFacultyService } from './university-faculty.service';
import { UniversityFacultyCreateService } from './university-faculty-create.service';
import { UniversityDepartmentsService } from './university-departments.service';
import { UniversityDepartmentsMutationsService } from './university-departments-mutations.service';
import { UniversityDashboardService } from './university-dashboard.service';
import { UniversityRegistrarDashboardService } from './university-registrar-dashboard.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [
    UniversityController,
    UniversityFacultyController,
    UniversityDepartmentsController,
    UniversityDashboardController,
    UniversityChairController,
    UniversityRegistrarController,
  ],
  providers: [
    UniversityService,
    UniversityFacultyService,
    UniversityFacultyCreateService,
    UniversityDepartmentsService,
    UniversityDepartmentsMutationsService,
    UniversityDashboardService,
    UniversityRegistrarDashboardService,
  ],
  exports: [UniversityService],
})
export class UniversityModule {}
