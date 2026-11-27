import { Module } from '@nestjs/common';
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
  DenyAllTertiaryCapabilityGrants,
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

/**
 * features/feature-62 FR-016..FR-019 (group g4): faculty/department versions,
 * academic-office appointments and the disabled professional-registration
 * preparation path. Every decision source is bound to its deny-by-default
 * implementation until an owner decision supplies a real one.
 */
@Module({
  imports: [PrismaModule],
  controllers: [
    UniversityFacultyVersionsController,
    UniversityDepartmentVersionsController,
    UniversityAppointmentsController,
    UniversityProfessionalRegistrationController,
  ],
  providers: [
    UniversityFacultyVersionsService,
    UniversityDepartmentVersionsService,
    UniversityAppointmentsService,
    UniversityProfessionalRegistrationService,
    {
      provide: TERTIARY_CAPABILITY_GRANTS,
      useClass: DenyAllTertiaryCapabilityGrants,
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
  ],
  exports: [STAFF_LEAF_ASSIGNMENTS],
})
export class UniversityStructureVersionsModule {}
