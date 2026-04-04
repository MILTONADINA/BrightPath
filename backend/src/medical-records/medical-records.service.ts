import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import { CreateMedicalRecordDto } from './dto/create-medical-record.dto';
import { UpdateMedicalRecordDto } from './dto/update-medical-record.dto';
import { Prisma } from '@prisma/client';

/** Fields that must be encrypted at rest for PII/medical compliance */
const ENCRYPTED_FIELDS = [
  'blood_group',
  'known_allergies',
  'current_medications',
  'insurance_policy_number',
  'genotype',
] as const;

@Injectable()
export class MedicalRecordsService {
  constructor(
    private prisma: PrismaService,
    private encryption: EncryptionService,
  ) {}

  /** Encrypt sensitive fields before writing to DB */
  private encryptRecord<T extends Record<string, any>>(data: T): T {
    const result = { ...data } as Record<string, any>;
    for (const field of ENCRYPTED_FIELDS) {
      if (result[field] !== undefined && result[field] !== null && result[field] !== '') {
        result[field] = this.encryption.encrypt(String(result[field]));
      }
    }
    return result as T;
  }

  /** Decrypt sensitive fields after reading from DB */
  private decryptRecord<T extends Record<string, any>>(record: T): T {
    if (!record) return record;
    const result = { ...record } as Record<string, any>;
    for (const field of ENCRYPTED_FIELDS) {
      if (result[field] !== undefined && result[field] !== null && result[field] !== '') {
        try {
          result[field] = this.encryption.decrypt(String(result[field]));
        } catch {
          // If decryption fails, field may not be encrypted (legacy data) — leave as-is
        }
      }
    }
    return result as T;
  }

  async create(createDto: CreateMedicalRecordDto) {
    // Check if medical record already exists for this student
    const existing = await this.prisma.student_medical_records.findUnique({
      where: { student_id: createDto.student_id },
    });

    if (existing) {
      throw new ForbiddenException(
        'Medical record already exists for this student',
      );
    }

    const { tenant_id, student_id, ...medicalData } = createDto;

    // Build data aligned with the actual Prisma schema
    const prismaData: Prisma.student_medical_recordsUncheckedCreateInput = {
      student_id,
      tenant_id,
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

    // Encrypt sensitive fields before persisting
    const encryptedData = this.encryptRecord(prismaData);

    return this.prisma.student_medical_records.create({
      data: encryptedData,
    });
  }

  async findAll(tenantId: string) {
    const records = await this.prisma.student_medical_records.findMany({
      where: { tenant_id: tenantId },
      include: {
        students: {
          select: {
            id: true,
            admission_number: true,
            first_name: true,
            last_name: true,
          },
        },
      },
      orderBy: {
        created_at: 'desc',
      },
      take: 100,
    });
    return records.map((r) => this.decryptRecord(r));
  }

  async findByStudent(studentId: string, tenantId: string) {
    const record = await this.prisma.student_medical_records.findFirst({
      where: {
        student_id: studentId,
        tenant_id: tenantId,
      },
      include: {
        students: true,
      },
    });

    if (!record) {
      throw new NotFoundException(
        `Medical record for student ${studentId} not found`,
      );
    }

    return this.decryptRecord(record);
  }

  async update(
    studentId: string,
    tenantId: string,
    updateDto: UpdateMedicalRecordDto,
  ) {
    // Verify record exists
    await this.findByStudent(studentId, tenantId);

    // Build update data, excluding tenant_id and student_id
    const updateData: Prisma.student_medical_recordsUpdateInput = {
      updated_at: new Date(),
    };

    if (updateDto.blood_group !== undefined) {
      updateData.blood_group = updateDto.blood_group;
    }
    if (updateDto.genotype !== undefined) {
      updateData.genotype = updateDto.genotype;
    }
    if (updateDto.known_allergies !== undefined) {
      updateData.known_allergies = updateDto.known_allergies;
    }
    if (updateDto.current_medications !== undefined) {
      updateData.current_medications = updateDto.current_medications;
    }
    if (updateDto.medical_conditions !== undefined) {
      updateData.medical_conditions = updateDto.medical_conditions;
    }
    if (updateDto.disabilities !== undefined) {
      updateData.disabilities = updateDto.disabilities;
    }
    if (updateDto.immunization_status !== undefined) {
      updateData.immunization_status = JSON.parse(
        JSON.stringify(updateDto.immunization_status),
      ) as Prisma.InputJsonValue;
    }
    if (updateDto.insurance_provider !== undefined) {
      updateData.insurance_provider = updateDto.insurance_provider;
    }
    if (updateDto.insurance_policy_number !== undefined) {
      updateData.insurance_policy_number = updateDto.insurance_policy_number;
    }
    if (updateDto.emergency_medical_contact !== undefined) {
      updateData.emergency_medical_contact =
        updateDto.emergency_medical_contact;
    }
    if (updateDto.special_dietary_requirements !== undefined) {
      updateData.special_dietary_requirements =
        updateDto.special_dietary_requirements;
    }

    // Encrypt sensitive fields before persisting
    const encryptedData = this.encryptRecord(updateData as Record<string, any>);

    return this.prisma.student_medical_records.update({
      where: { student_id: studentId },
      data: encryptedData,
    });
  }

  async remove(studentId: string, tenantId: string) {
    // Verify record exists
    await this.findByStudent(studentId, tenantId);

    // Hard delete (schema doesn't support soft delete for medical records)
    return this.prisma.student_medical_records.deleteMany({
      where: { student_id: studentId, tenant_id: tenantId },
    });
  }

  // Get emergency medical information (limited fields for quick access)
  async getEmergencyInfo(studentId: string, tenantId: string) {
    const record = await this.prisma.student_medical_records.findFirst({
      where: {
        student_id: studentId,
        tenant_id: tenantId,
      },
      select: {
        blood_group: true,
        genotype: true,
        known_allergies: true,
        medical_conditions: true,
        emergency_medical_contact: true,
        students: {
          select: {
            first_name: true,
            last_name: true,
            admission_number: true,
          },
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
