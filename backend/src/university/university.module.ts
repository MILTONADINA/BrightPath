import { Module } from '@nestjs/common';
import { UniversityController } from './university.controller';
import { UniversityFacultyController } from './university-faculty.controller';
import { UniversityDepartmentsController } from './university-departments.controller';
import { UniversityDashboardController } from './university-dashboard.controller';
import { UniversityChairController } from './university-chair.controller';
import { UniversityRegistrarController } from './university-registrar.controller';
import { UniversityService } from './university.service';
import { UniversityFacultyService } from './university-faculty.service';
import { UniversityDepartmentsService } from './university-departments.service';
import { UniversityDashboardService } from './university-dashboard.service';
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
    UniversityDepartmentsService,
    UniversityDashboardService,
  ],
  exports: [UniversityService],
})
export class UniversityModule {}
