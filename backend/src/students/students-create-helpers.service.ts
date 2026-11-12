import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CreateStudentDto } from './dto/create-student.dto';
import { MedicalRecordsEncryptionService } from '../medical-records/medical-records-encryption.service';
import { PrismaService } from '../prisma/prisma.service';
import { assertEnrollmentTargetsInTenant } from '../enrollments/enrollment-tenant-guard';
import { assertSectionHasCapacity } from '../enrollments/enrollment-capacity-guard';
import { findStudentSchoolSection } from './student-school-placement.helper';
import { resolveChildGuardian } from './students-guardian-link.helper';
import { ENROLLMENT_STATUS_ENROLLED } from './enrollment-status';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import {
  appliedMedicalRecordWrite,
  STUDENT_MEDICAL_RECORD_APPLIED_SELECT,
} from '../medical-records/student-medical-record-applied.select';

type Tx = Prisma.TransactionClient;

@Injectable()
export class StudentsCreateHelpersService {
  constructor(
    private readonly medicalEncryption: MedicalRecordsEncryptionService,
    private readonly prisma: PrismaService,
  ) {}

  async attachGuardian(
    tx: Tx,
    studentId: string,
    data: CreateStudentDto,
    tenant_id: string,
    organizationId: string,
  ): Promise<void> {
    const {
      guardian_title,
      guardian_first_name,
      guardian_last_name,
      guardian_phone,
      guardian_phone_secondary,
      guardian_email,
      guardian_address,
      guardian_occupation,
      guardian_employer,
      guardian_relationship,
    } = data;
    // FR-016: a single-part guardian name is valid.
    if (!data.guardian_id && !guardian_first_name && !guardian_last_name) {
      return;
    }

    // INV-TENANCY-025: reuse only by explicit, school-scoped guardian_id;
    // phone/email collisions are refused, never linked.
    const guardianId =
      (await resolveChildGuardian(tx, tenant_id, organizationId, data)) ??
      (
        await tx.guardians.create({
          data: {
            title: guardian_title || null,
            first_name: guardian_first_name ?? '',
            last_name: guardian_last_name ?? '',
            phone_primary: guardian_phone || '',
            phone_secondary: guardian_phone_secondary || null,
            email: guardian_email || null,
            address: guardian_address || null,
            occupation: guardian_occupation || null,
            employer: guardian_employer || null,
            tenant_id,
          },
        })
      ).id;
    await tx.student_guardians.create({
      data: {
        student_id: studentId,
        guardian_id: guardianId,
        relationship: guardian_relationship || 'guardian',
        tenant_id,
        is_emergency_contact: true,
      },
    });
  }

  async attachMedicalRecord(
    tx: Tx,
    studentId: string,
    data: CreateStudentDto,
    tenant_id: string,
  ): Promise<void> {
    const {
      blood_group,
      genotype,
      known_allergies,
      current_medications,
      medical_conditions,
      disabilities,
      insurance_provider,
      insurance_policy_number,
      emergency_medical_contact,
      special_dietary_requirements,
    } = data;
    const hasMedicalData =
      blood_group ||
      genotype ||
      known_allergies ||
      current_medications ||
      medical_conditions ||
      disabilities ||
      insurance_provider ||
      insurance_policy_number ||
      emergency_medical_contact ||
      special_dietary_requirements;
    if (!hasMedicalData) return;

    // Encrypt the complete PHI set through the SAME typed-envelope path used by
    // MedicalRecordsService.create, so enrollment-time writes cannot bypass it.
    const encrypted = this.medicalEncryption.encryptRecord({
      blood_group: blood_group || null,
      genotype: genotype || null,
      known_allergies: known_allergies || null,
      current_medications: current_medications || null,
      medical_conditions: medical_conditions || null,
      disabilities: disabilities || null,
      insurance_provider: insurance_provider || null,
      insurance_policy_number: insurance_policy_number || null,
      emergency_medical_contact: emergency_medical_contact || null,
      special_dietary_requirements: special_dietary_requirements || null,
    });

    await tx.student_medical_records.create({
      data: appliedMedicalRecordWrite({
        student_id: studentId,
        ...encrypted,
        tenant_id,
      }),
      select: STUDENT_MEDICAL_RECORD_APPLIED_SELECT,
    });
  }

  async attachEnrollment(
    tx: Tx,
    studentId: string,
    data: CreateStudentDto,
    tenant_id: string,
    organizationId: string,
  ): Promise<void> {
    const { class_section_id, academic_year_id } = data;
    if (Boolean(class_section_id) !== Boolean(academic_year_id)) {
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'Class section and academic year must be provided together',
        { class_section_id, academic_year_id },
      );
    }
    if (!class_section_id || !academic_year_id) return;
    // Validate both client-supplied FKs against the caller's tenant BEFORE the
    // write (mirrors EnrollmentsMutationsService — R9-02). class_section_id FKs
    // class_sections and academic_year_id is a NOT-NULL FK; a foreign or invalid
    // id 404s the whole enrollment so a tenant-A creator can never plant a
    // tenant-B FK that leaks that tenant's section/grade/year via read includes.
    await assertEnrollmentTargetsInTenant(this.prisma, tenant_id, {
      classSectionId: class_section_id,
      academicYearId: academic_year_id,
    });

    const section = await findStudentSchoolSection(
      tx,
      tenant_id,
      organizationId,
      class_section_id,
    );
    // grade_level_id is a NOT-NULL FK on student_enrollments but nullable on
    // class_sections. Stamping the nil-UUID sentinel here guaranteed an FK
    // violation that rolled back the whole student create with a raw 500 — a
    // section with no grade level cannot be enrolled, so reject cleanly up front.
    if (!section.grade_level_id) {
      throw new DomainException(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'Selected class section has no grade level; assign one before enrolling',
        { class_section_id },
      );
    }
    // The normal /enrollments create path enforces this same cap. Without
    // parity, "create student + initial class" can overfill the section.
    await assertSectionHasCapacity(tx, tenant_id, class_section_id);
    await tx.student_enrollments.create({
      data: {
        student_id: studentId,
        class_section_id,
        academic_year_id,
        grade_level_id: section.grade_level_id,
        status: ENROLLMENT_STATUS_ENROLLED,
        // enrollment_date is @db.Date: tenant-local calendar day at UTC-midnight.
        enrollment_date: new Date(
          await resolveTenantLocalDate(this.prisma, tenant_id),
        ),
        tenant_id,
      },
    });
  }
}
