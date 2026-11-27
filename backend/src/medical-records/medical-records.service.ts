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
import {
  listMedicalRecordsPage,
  medicalRecordSafetyStats,
} from './medical-records-read.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { medicalRecordScopeWhere } from './medical-records-organization-scope.helper';
import {
  appliedMedicalRecordWrite,
  buildAppliedMedicalRecordUpdate,
  STUDENT_MEDICAL_RECORD_APPLIED_SELECT,
} from './student-medical-record-applied.select';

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

  create(createDto: CreateMedicalRecordDto, scope?: ActorOrganizationScope) {
    return this.encryptionService.create(createDto, scope);
  }

  getEmergencyInfo(
    studentId: string,
    tenantId: string,
    scope?: ActorOrganizationScope,
  ) {
    return this.encryptionService.getEmergencyInfo(studentId, tenantId, scope);
  }

  // ── Local methods ──

  findAll(
    tenantId: string,
    query: { page?: number; limit?: number; search?: string } = {},
    scope?: ActorOrganizationScope,
  ) {
    return listMedicalRecordsPage(
      this.prisma,
      this.encryptionService,
      tenantId,
      query,
      scope,
    );
  }

  getStatistics(tenantId: string, scope?: ActorOrganizationScope) {
    return medicalRecordSafetyStats(this.prisma, tenantId, scope);
  }

  async findByStudent(
    studentId: string,
    tenantId: string,
    scope?: ActorOrganizationScope,
  ) {
    const record = await this.prisma.student_medical_records.findFirst({
      where: {
        student_id: studentId,
        ...medicalRecordScopeWhere(tenantId, scope),
      },
      select: {
        ...STUDENT_MEDICAL_RECORD_APPLIED_SELECT,
        students: { select: STUDENT_IDENTITY_SELECT },
      },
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
    scope?: ActorOrganizationScope,
  ) {
    const updateData = buildAppliedMedicalRecordUpdate(updateDto);

    const encryptedData = appliedMedicalRecordWrite(
      this.encryptionService.encryptRecord(
        updateData as Record<string, unknown>,
      ),
    ) as Prisma.student_medical_recordsUpdateManyMutationInput;

    const where = {
      student_id: studentId,
      ...medicalRecordScopeWhere(tenantId, scope),
    };
    const stored = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.student_medical_records.updateMany({
        where,
        data: encryptedData,
      });
      if (updated.count !== 1) {
        throw new NotFoundException(
          `Medical record for student ${studentId} not found`,
        );
      }
      return tx.student_medical_records.findFirst({
        where,
        select: {
          ...STUDENT_MEDICAL_RECORD_APPLIED_SELECT,
          students: { select: STUDENT_IDENTITY_SELECT },
        },
      });
    });
    if (!stored) throw new ConflictException('Medical record update was lost');
    return this.encryptionService.decryptRecord(stored);
  }

  async remove(
    studentId: string,
    tenantId: string,
    userId: string,
    scope?: ActorOrganizationScope,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const where = {
        student_id: studentId,
        ...medicalRecordScopeWhere(tenantId, scope),
      };
      const record = await tx.student_medical_records.findFirst({
        where,
        select: STUDENT_MEDICAL_RECORD_APPLIED_SELECT,
      });
      if (!record) {
        throw new NotFoundException(
          `Medical record for student ${studentId} not found`,
        );
      }
      const deleted = await tx.student_medical_records.deleteMany({
        where,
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
