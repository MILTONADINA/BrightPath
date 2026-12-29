import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ACTIVE_RELEASE_PROFILE_PROVIDER } from '../common/active-release-profile';
import { FamilyRouteAdmissionMiddleware } from '../common/family-route-admission.middleware';
import { PrismaModule } from '../prisma/prisma.module';
import { UniversityFacultyVersionsController } from './university-faculty-versions.controller';
import { UniversityDepartmentVersionsController } from './university-department-versions.controller';
import { UniversityAppointmentsController } from './university-appointments.controller';
import { UniversityProfessionalRegistrationController } from './university-professional-registration.controller';
import { UniversityFacultyVersionsService } from './university-faculty-versions.service';
import { UniversityDepartmentVersionsService } from './university-department-versions.service';
import { UniversityAppointmentsService } from './university-appointments.service';
import { UniversityProfessionalRegistrationService } from './university-professional-registration.service';
import {
  ACADEMIC_OFFICE_POLICY,
  ACADEMIC_STRUCTURE_RULES,
  NoAcademicOfficePolicy,
  NoAcademicStructureRules,
  NoRegistrationPreparationAuthority,
  REGISTRATION_PREPARATION_AUTHORITY,
  TERTIARY_CAPABILITY_GRANTS,
} from './university-tertiary-ports';
import {
  PrismaStaffLeafAssignmentReader,
  STAFF_LEAF_ASSIGNMENTS,
} from './university-staff-assignment.reader';
import { StoredStructureCapabilityGrants } from './university-stored-grants.helper';

const STRUCTURE_CONTROLLERS = [
  UniversityFacultyVersionsController,
  UniversityDepartmentVersionsController,
  UniversityAppointmentsController,
  UniversityProfessionalRegistrationController,
];

/**
 * features/feature-62 FR-016..FR-019 (group g4): faculty/department versions,
 * academic-office appointments and the disabled professional-registration
 * preparation path. Capability grants answer from the one stored reader
 * (feature 30 FR-072c); every other decision source is bound to its
 * deny-by-default implementation until an owner decision supplies a real one.
 */
@Module({
  imports: [PrismaModule],
  controllers: [...STRUCTURE_CONTROLLERS],
  providers: [
    UniversityFacultyVersionsService,
    UniversityDepartmentVersionsService,
    UniversityAppointmentsService,
    UniversityProfessionalRegistrationService,
    {
      provide: TERTIARY_CAPABILITY_GRANTS,
      useClass: StoredStructureCapabilityGrants,
    },
    { provide: ACADEMIC_STRUCTURE_RULES, useClass: NoAcademicStructureRules },
    { provide: ACADEMIC_OFFICE_POLICY, useClass: NoAcademicOfficePolicy },
    {
      provide: REGISTRATION_PREPARATION_AUTHORITY,
      useClass: NoRegistrationPreparationAuthority,
    },
    {
      provide: STAFF_LEAF_ASSIGNMENTS,
      useClass: PrismaStaffLeafAssignmentReader,
    },
    ACTIVE_RELEASE_PROFILE_PROVIDER,
    FamilyRouteAdmissionMiddleware,
  ],
  exports: [STAFF_LEAF_ASSIGNMENTS],
})
export class UniversityStructureVersionsModule implements NestModule {
  /** Feature 61 FR-003 / US-61.1: BP-TERTIARY family admission, fail-closed. */
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(FamilyRouteAdmissionMiddleware)
      .forRoutes(...STRUCTURE_CONTROLLERS);
  }
}
