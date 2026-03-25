import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMedicalRecordDto } from './dto/create-medical-record.dto';
import { UpdateMedicalRecordDto } from './dto/update-medical-record.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class MedicalRecordsService {
  constructor(private prisma: PrismaService) {}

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

    return this.prisma.student_medical_records.create({
      data: prismaData,
    });
  }

  async findAll(tenantId: string) {
    return this.prisma.student_medical_records.findMany({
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

    return record;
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

    return this.prisma.student_medical_records.update({
      where: { student_id: studentId },
      data: updateData,
    });
  }

  async remove(studentId: string, tenantId: string) {
    // Verify record exists
    await this.findByStudent(studentId, tenantId);

    // Hard delete (schema doesn't support soft delete for medical records)
    return this.prisma.student_medical_records.delete({
      where: { student_id: studentId },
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

    return record;
  }
}
