import { Module } from '@nestjs/common';
import { DepartmentsController } from './departments.controller';
import { DepartmentsService } from './departments.service';
import { PrismaModule } from '../prisma/prisma.module';
import { DepartmentCapabilityGuard } from './department-capability.guard';

@Module({
  imports: [PrismaModule],
  controllers: [DepartmentsController],
  // Deny-by-default (OWNER-GRANT-001): no DEPARTMENT_CAPABILITY_GRANTS source
  // is bound until Feature 30 issues grants, so every route refuses.
  providers: [DepartmentsService, DepartmentCapabilityGuard],
  exports: [DepartmentsService],
})
export class DepartmentsModule {}
