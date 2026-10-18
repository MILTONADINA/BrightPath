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
import {
  decryptMedicalRecord,
  encryptMedicalRecord,
} from './medical-records-crypto.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  medicalRecordScopeWhere,
  medicalStudentOrganizationSql,
  medicalStudentOrganizationWhere,
  requireMedicalScope,
} from './medical-records-organization-scope.helper';
import {
  appliedMedicalRecordWrite,
  STUDENT_MEDICAL_RECORD_APPLIED_SELECT,
} from './student-medical-record-applied.select';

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

  encryptRecord<T extends Record<string, unknown>>(data: T): T {
    return encryptMedicalRecord(data, this.encryption);
  }

  decryptRecord<T extends Record<string, unknown>>(record: T): T {
    return decryptMedicalRecord(record, this.encryption);
  }

  async create(
    createDto: CreateMedicalRecordDto,
    scopeValue?: ActorOrganizationScope,
  ) {
    // tenant_id is server-injected by the controller from the caller's JWT and
    // is optional on the DTO (the client never sends it). Narrow to a string for
    // the NOT-NULL column; a missing value means a misconfigured tenant context.
    const tenantId = createDto.tenant_id;
    if (!tenantId) {
      throw new BadRequestException('Missing tenant context');
    }
    const scope = requireMedicalScope(tenantId, scopeValue);
    const student = await this.prisma.students.findFirst({
      where: {
        id: createDto.student_id,
        tenant_id: tenantId,
        deleted_at: null,
        ...medicalStudentOrganizationWhere(scope),
      },
      select: { id: true },
    });
    if (!student) {
      throw new NotFoundException(
        `Student ${createDto.student_id} not found in this tenant`,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const organizationSql = medicalStudentOrganizationSql(scope);
      const [lockedStudent] = await tx.$queryRaw<Array<{ id: string }>>(
        Prisma.sql`
          SELECT s.id FROM public.students AS s
          WHERE s.id = ${createDto.student_id}::uuid
            AND s.tenant_id = ${tenantId}::uuid
            AND s.deleted_at IS NULL
            ${organizationSql}
          FOR UPDATE
        `,
      );
      if (!lockedStudent) {
        throw new NotFoundException(
          `Student ${createDto.student_id} not found in this tenant`,
        );
      }
      const existing = await tx.student_medical_records.findFirst({
        where: {
          student_id: createDto.student_id,
          ...medicalRecordScopeWhere(tenantId, scope),
        },
        select: { id: true },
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
        ...medicalData,
        immunization_status: medicalData.immunization_status
          ? (JSON.parse(
              JSON.stringify(medicalData.immunization_status),
            ) as Prisma.InputJsonValue)
          : Prisma.JsonNull,
        updated_at: new Date(),
      };
      const stored = await tx.student_medical_records.create({
        data: appliedMedicalRecordWrite(
          this.encryptRecord(prismaData) as Record<string, unknown>,
        ) as Prisma.student_medical_recordsUncheckedCreateInput,
        select: STUDENT_MEDICAL_RECORD_APPLIED_SELECT,
      });
      return this.decryptRecord(stored);
    });
  }

  async getEmergencyInfo(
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
