import { Module } from '@nestjs/common';
import { DepartmentsController } from './departments.controller';
import { DepartmentsService } from './departments.service';
import { PrismaModule } from '../prisma/prisma.module';
import {
  DEPARTMENT_CAPABILITY_GRANTS,
  DepartmentCapabilityGuard,
} from './department-capability.guard';
import { StoredDepartmentCapabilityGrants } from './department-stored-grants';
import { DepartmentReleaseProfileGuard } from './department-release-profile.guard';
import { departmentsControllerRegistered } from './department-release-profile.helper';
import { DepartmentFamilyOperationGuard } from '../common/guards/department-family-operation.guard';
import { GovernedDepartmentsService } from './school-records/governed-departments.service';

/**
 * Feature 13 FR-003 (O-13-1, LB-06-F15): in a release-restricted runtime the
 * `/departments` controller is registered only when the version-controlled
 * release profile enables one of its operations, which FIRST_SCHOOL_PORTAL_V1
 * does not; the routes are then absent from the router (404) and from the
 * OpenAPI document built from that runtime. Development and test keep them.
 */
export const DEPARTMENTS_CONTROLLERS = departmentsControllerRegistered(
  process.env,
)
  ? [DepartmentsController]
  : [];

@Module({
  imports: [PrismaModule],
  controllers: [...DEPARTMENTS_CONTROLLERS],
  // Deny-by-default (OWNER-GRANT-001): a route answers only a stored named
  // school grant (Feature 30 FR-073).
  // FR-004: DepartmentFamilyOperationGuard is the admission check every
  // specialist-family handler, job, export or SDK method must pass; no family
  // operation exists, so nothing here uses it yet.
  providers: [
    // feature-62 SR-004: the readers that also see governed memberships.
    { provide: DepartmentsService, useClass: GovernedDepartmentsService },
    {
      provide: DEPARTMENT_CAPABILITY_GRANTS,
      useClass: StoredDepartmentCapabilityGrants,
    },
    DepartmentCapabilityGuard,
    DepartmentReleaseProfileGuard,
    DepartmentFamilyOperationGuard,
  ],
  exports: [DepartmentsService, DepartmentFamilyOperationGuard],
})
export class DepartmentsModule {}
