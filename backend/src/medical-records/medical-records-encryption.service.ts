import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  OnModuleInit,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/encryption.service';
import { CreateMedicalRecordDto } from './dto/create-medical-record.dto';
import { Prisma } from '@prisma/client';
import {
  decryptMedicalRecord,
  encryptMedicalRecord,
  migrateMedicalEncryptionEnvelopes,
} from './medical-records-crypto.helper';

/**
 * MedicalRecordsEncryptionService — create/getEmergency + encryption helpers split
 * from MedicalRecordsService.
 */
@Injectable()
export class MedicalRecordsEncryptionService implements OnModuleInit {
  constructor(
    private prisma: PrismaService,
    private encryption: EncryptionService,
  ) {}

  async onModuleInit() {
    await migrateMedicalEncryptionEnvelopes(this.prisma, this.encryption);
  }

  encryptRecord<T extends Record<string, unknown>>(data: T): T {
    return encryptMedicalRecord(data, this.encryption);
  }

  decryptRecord<T extends Record<string, unknown>>(record: T): T {
    return decryptMedicalRecord(record, this.encryption);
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

    return this.prisma.$transaction(async (tx) => {
      const [lockedStudent] = await tx.$queryRaw<Array<{ id: string }>>(
        Prisma.sql`
          SELECT id FROM public.students
          WHERE id = ${createDto.student_id}::uuid
            AND tenant_id = ${tenantId}::uuid
            AND deleted_at IS NULL
          FOR UPDATE
        `,
      );
      if (!lockedStudent) {
        throw new NotFoundException(
          `Student ${createDto.student_id} not found in this tenant`,
        );
      }
      const existing = await tx.student_medical_records.findFirst({
        where: { student_id: createDto.student_id, tenant_id: tenantId },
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
        data: this.encryptRecord(prismaData),
      });
      return this.decryptRecord(stored);
    });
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
