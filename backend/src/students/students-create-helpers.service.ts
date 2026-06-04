import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { CreateStudentDto } from './dto/create-student.dto';
import { MedicalRecordsEncryptionService } from '../medical-records/medical-records-encryption.service';

// Sub-service holding the three optional side-effect blocks of student
// creation that operate inside a Prisma transaction (guardian linking,
// medical record initialisation, enrollment row). Pulled out of the
// 181-line `create` method on StudentsCoreService so the parent stays
// under the 200-LOC Q-10 limit while keeping the transaction boundary
// intact — each helper takes the transaction client `tx` directly.

type Tx = Prisma.TransactionClient;

@Injectable()
export class StudentsCreateHelpersService {
  constructor(
    private readonly medicalEncryption: MedicalRecordsEncryptionService,
  ) {}

  async attachGuardian(
    tx: Tx,
    studentId: string,
    data: CreateStudentDto,
    tenant_id: string,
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
    if (!guardian_first_name || !guardian_last_name) return;

    let guardian = await tx.guardians.findFirst({
      where: {
        tenant_id,
        OR: [
          ...(guardian_phone ? [{ phone_primary: guardian_phone }] : []),
          ...(guardian_email ? [{ email: guardian_email }] : []),
        ],
      },
    });
    if (!guardian) {
      guardian = await tx.guardians.create({
        data: {
          title: guardian_title || null,
          first_name: guardian_first_name,
          last_name: guardian_last_name,
          phone_primary: guardian_phone || '',
          phone_secondary: guardian_phone_secondary || null,
          email: guardian_email || null,
          address: guardian_address || null,
          occupation: guardian_occupation || null,
          employer: guardian_employer || null,
          tenant_id,
        },
      });
    }
    await tx.student_guardians.create({
      data: {
        student_id: studentId,
        guardian_id: guardian.id,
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
      emergency_medical_contact;
    if (!hasMedicalData) return;

    // Encrypt the PII fields through the SAME path MedicalRecordsService.create
    // uses (encryptRecord covers blood_group/genotype/known_allergies/
    // current_medications/insurance_policy_number), so enrollment-time writes
    // are never stored as plaintext regardless of the entry path.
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
      data: {
        student_id: studentId,
        ...encrypted,
        tenant_id,
      },
    });
  }

  async attachEnrollment(
    tx: Tx,
    studentId: string,
    data: CreateStudentDto,
    tenant_id: string,
  ): Promise<void> {
    const { class_section_id, academic_year_id } = data;
    if (!class_section_id || !academic_year_id) return;

    // Tenant-scope the class lookup: a creator must not be able to read
    // another tenant's grade_level_id by passing a foreign class_section_id.
    const classSection = await tx.classes.findFirst({
      where: { id: class_section_id, tenant_id },
    });
    const gradeLevelId =
      classSection?.grade_level_id || '00000000-0000-0000-0000-000000000000';
    await tx.student_enrollments.create({
      data: {
        student_id: studentId,
        class_section_id,
        academic_year_id,
        grade_level_id: gradeLevelId,
        status: 'active',
        enrollment_date: new Date(),
        tenant_id,
      },
    });
  }
}
