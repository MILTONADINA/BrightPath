import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import { CreateMedicalRecordDto } from './dto/create-medical-record.dto';
import { UpdateMedicalRecordDto } from './dto/update-medical-record.dto';
import { Prisma } from '@prisma/client';
import { MedicalRecordsEncryptionService } from './medical-records-encryption.service';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { populatedMedicalFields } from './medical-records-audit.helper';

@Injectable()
export class MedicalRecordsService {
  constructor(
    private prisma: PrismaService,
    private encryption: EncryptionService,
    private encryptionService: MedicalRecordsEncryptionService,
  ) {}

  /** Exposed for tests — delegates to MedicalRecordsEncryptionService */
  decryptRecord<T extends Record<string, unknown>>(record: T): T {
    return this.encryptionService.decryptRecord(record);
  }

  // ── Delegated to MedicalRecordsEncryptionService ──

  create(createDto: CreateMedicalRecordDto) {
    return this.encryptionService.create(createDto);
  }

  getEmergencyInfo(studentId: string, tenantId: string) {
    return this.encryptionService.getEmergencyInfo(studentId, tenantId);
  }

  // ── Local methods ──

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
      orderBy: { created_at: 'desc' },
      take: 100,
    });
    return records.map((r) => this.encryptionService.decryptRecord(r));
  }

  async findByStudent(studentId: string, tenantId: string) {
    const record = await this.prisma.student_medical_records.findFirst({
      where: { student_id: studentId, tenant_id: tenantId },
      include: { students: { select: STUDENT_IDENTITY_SELECT } },
    });

    if (!record) {
      throw new NotFoundException(
        `Medical record for student ${studentId} not found`,
      );
    }

    return this.encryptionService.decryptRecord(record);
  }

  async update(
    studentId: string,
    tenantId: string,
    updateDto: UpdateMedicalRecordDto,
  ) {
    await this.findByStudent(studentId, tenantId);

    const updateData: Prisma.student_medical_recordsUpdateInput = {
      updated_at: new Date(),
    };

    if (updateDto.blood_group !== undefined)
      updateData.blood_group = updateDto.blood_group;
    if (updateDto.genotype !== undefined)
      updateData.genotype = updateDto.genotype;
    if (updateDto.known_allergies !== undefined)
      updateData.known_allergies = updateDto.known_allergies;
    if (updateDto.current_medications !== undefined)
      updateData.current_medications = updateDto.current_medications;
    if (updateDto.medical_conditions !== undefined)
      updateData.medical_conditions = updateDto.medical_conditions;
    if (updateDto.disabilities !== undefined)
      updateData.disabilities = updateDto.disabilities;
    if (updateDto.immunization_status !== undefined) {
      updateData.immunization_status = JSON.parse(
        JSON.stringify(updateDto.immunization_status),
      ) as Prisma.InputJsonValue;
    }
    if (updateDto.insurance_provider !== undefined)
      updateData.insurance_provider = updateDto.insurance_provider;
    if (updateDto.insurance_policy_number !== undefined)
      updateData.insurance_policy_number = updateDto.insurance_policy_number;
    if (updateDto.emergency_medical_contact !== undefined)
      updateData.emergency_medical_contact =
        updateDto.emergency_medical_contact;
    if (updateDto.special_dietary_requirements !== undefined)
      updateData.special_dietary_requirements =
        updateDto.special_dietary_requirements;

    const encryptedData = this.encryptionService.encryptRecord(
      updateData as Record<string, any>,
    );

    const stored = await this.prisma.student_medical_records.update({
      where: { student_id: studentId },
      data: encryptedData,
    });
    return this.encryptionService.decryptRecord(stored);
  }

  async remove(studentId: string, tenantId: string, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const record = await tx.student_medical_records.findFirst({
        where: { student_id: studentId, tenant_id: tenantId },
      });
      if (!record) {
        throw new NotFoundException(
          `Medical record for student ${studentId} not found`,
        );
      }
      const deleted = await tx.student_medical_records.deleteMany({
        where: { student_id: studentId, tenant_id: tenantId },
      });
      if (deleted.count !== 1) {
        throw new ConflictException('Medical record was already deleted');
      }
      await tx.audit_logs.create({
        data: {
          tenant_id: tenantId,
          user_id: userId || null,
          action: 'DELETE',
          resource_type: 'MedicalRecord',
          resource_id: studentId,
          changes: {
            fields: populatedMedicalFields(record),
            hardDelete: true,
          },
          status: 'success',
        },
      });
      return deleted;
    });
  }
}
