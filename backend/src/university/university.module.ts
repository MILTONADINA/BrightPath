import { Module } from '@nestjs/common';
import { UniversityController } from './university.controller';
import { UniversityService } from './university.service';
import { UniversityFacultyService } from './university-faculty.service';
import { UniversityDepartmentsService } from './university-departments.service';
import { UniversityDashboardService } from './university-dashboard.service';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule],
  controllers: [UniversityController],
  providers: [UniversityService, UniversityFacultyService, UniversityDepartmentsService, UniversityDashboardService],
  exports: [UniversityService],
})
export class UniversityModule {}
