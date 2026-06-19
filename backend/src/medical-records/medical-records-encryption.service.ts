import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import { CreateMedicalRecordDto } from './dto/create-medical-record.dto';
import { Prisma } from '@prisma/client';

/** Fields that must be encrypted at rest for PII/medical compliance */
const ENCRYPTED_FIELDS = [
  'blood_group',
  'known_allergies',
  'current_medications',
  'insurance_policy_number',
  'genotype',
] as const;

/**
 * MedicalRecordsEncryptionService — create/getEmergency + encryption helpers split
 * from MedicalRecordsService.
 */
@Injectable()
export class MedicalRecordsEncryptionService {
  constructor(
    private prisma: PrismaService,
    private encryption: EncryptionService,
  ) {}

  encryptRecord<T extends Record<string, any>>(data: T): T {
    const result = { ...data } as Record<string, any>;
    for (const field of ENCRYPTED_FIELDS) {
      if (
        result[field] !== undefined &&
        result[field] !== null &&
        result[field] !== ''
      ) {
        result[field] = this.encryption.encrypt(String(result[field]));
      }
    }
    return result as T;
  }

  decryptRecord<T extends Record<string, any>>(record: T): T {
    if (!record) return record;
    const result = { ...record } as Record<string, any>;
    for (const field of ENCRYPTED_FIELDS) {
      if (
        result[field] !== undefined &&
        result[field] !== null &&
        result[field] !== ''
      ) {
        try {
          result[field] = this.encryption.decrypt(String(result[field]));
        } catch {
          // Legacy unencrypted data — leave as-is
        }
      }
    }
    return result as T;
  }

  async create(createDto: CreateMedicalRecordDto) {
    // tenant_id is server-injected by the controller from the caller's JWT and
    // is optional on the DTO (the client never sends it). Narrow to a string for
    // the NOT-NULL column; a missing value means a misconfigured tenant context.
    const tenantId = createDto.tenant_id;
    if (!tenantId) {
      throw new BadRequestException('Missing tenant context');
    }
    const student = await this.prisma.students.findFirst({
      where: {
        id: createDto.student_id,
        tenant_id: tenantId,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (!student) {
      throw new NotFoundException(
        `Student ${createDto.student_id} not found in this tenant`,
      );
    }

    const existing = await this.prisma.student_medical_records.findFirst({
      where: {
        student_id: createDto.student_id,
        tenant_id: tenantId,
      },
    });
    if (existing) {
      throw new ForbiddenException(
        'Medical record already exists for this student',
      );
    }

    const { student_id, ...medicalData } = createDto;

    const prismaData: Prisma.student_medical_recordsUncheckedCreateInput = {
      student_id,
      tenant_id: tenantId,
      blood_group: medicalData.blood_group,
      genotype: medicalData.genotype,
      known_allergies: medicalData.known_allergies,
      current_medications: medicalData.current_medications,
      medical_conditions: medicalData.medical_conditions,
      disabilities: medicalData.disabilities,
      immunization_status: medicalData.immunization_status
        ? (JSON.parse(
            JSON.stringify(medicalData.immunization_status),
          ) as Prisma.InputJsonValue)
        : Prisma.JsonNull,
      insurance_provider: medicalData.insurance_provider,
      insurance_policy_number: medicalData.insurance_policy_number,
      emergency_medical_contact: medicalData.emergency_medical_contact,
      special_dietary_requirements: medicalData.special_dietary_requirements,
      updated_at: new Date(),
    };

    const encryptedData = this.encryptRecord(prismaData);
    return this.prisma.student_medical_records.create({ data: encryptedData });
  }

  async getEmergencyInfo(studentId: string, tenantId: string) {
    const record = await this.prisma.student_medical_records.findFirst({
      where: { student_id: studentId, tenant_id: tenantId },
      select: {
        blood_group: true,
        genotype: true,
        known_allergies: true,
        medical_conditions: true,
        emergency_medical_contact: true,
        students: {
          select: { first_name: true, last_name: true, admission_number: true },
        },
      },
    });

    if (!record) {
      throw new NotFoundException(
        `Emergency info for student ${studentId} not found`,
      );
    }

    return this.decryptRecord(record);
  }
}
