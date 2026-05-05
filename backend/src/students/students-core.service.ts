import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { CreateStudentDto } from './dto/create-student.dto';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

interface FindAllOptions {
  userId: string;
  search?: string;
  status?: string;
  classId?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class StudentsCoreService {
  constructor(
    private prisma: PrismaService,
    private auditService: AuditService,
  ) {}

  async create(data: CreateStudentDto, userId: string) {
    let tenant_id = data.tenant_id;
    let organization_id = data.organization_id;

    if (!tenant_id && userId) {
      const user = await this.prisma.profiles.findUnique({
        where: { id: userId },
      });
      tenant_id = user?.tenant_id ?? '';
    }
    if (!tenant_id)
      throw new DomainException(
        ErrorCode.TENANT_NOT_FOUND,
        'Tenant ID is required to create student',
      );

    if (!organization_id) {
      const org = await this.prisma.organizations.findFirst({
        where: { tenant_id },
        select: { id: true },
      });
      if (!org)
        throw new DomainException(
          ErrorCode.RESOURCE_NOT_FOUND,
          'Organization ID is required and could not be resolved',
        );
      organization_id = org.id;
    }

    const {
      first_name,
      middle_name,
      last_name,
      preferred_name,
      admission_number,
      date_of_birth,
      gender,
      special_needs,
      enrollment_date,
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
      class_section_id,
      academic_year_id,
    } = data;

    return this.prisma.$transaction(async (tx) => {
      const student = await tx.students.create({
        data: {
          first_name,
          middle_name: middle_name || null,
          last_name,
          preferred_name: preferred_name || null,
          admission_number,
          date_of_birth: new Date(date_of_birth),
          gender,
          special_needs: special_needs || null,
          enrollment_date: new Date(enrollment_date),
          tenant_id: tenant_id,
          organization_id: organization_id,
        },
      });

      if (guardian_first_name && guardian_last_name) {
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
            student_id: student.id,
            guardian_id: guardian.id,
            relationship: guardian_relationship || 'guardian',
            tenant_id,
            is_emergency_contact: true,
          },
        });
      }

      const hasMedicalData =
        blood_group ||
        genotype ||
        known_allergies ||
        current_medications ||
        medical_conditions ||
        disabilities ||
        insurance_provider ||
        emergency_medical_contact;
      if (hasMedicalData) {
        await tx.student_medical_records.create({
          data: {
            student_id: student.id,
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
            tenant_id,
          },
        });
      }

      if (class_section_id && academic_year_id) {
        const classSection = await tx.classes.findUnique({
          where: { id: class_section_id },
        });
        const gradeLevelId =
          classSection?.grade_level_id ||
          '00000000-0000-0000-0000-000000000000';
        await tx.student_enrollments.create({
          data: {
            student_id: student.id,
            class_section_id,
            academic_year_id,
            grade_level_id: gradeLevelId,
            status: 'active',
            enrollment_date: new Date(),
            tenant_id,
          },
        });
      }

      this.auditService.log({
        tenantId: tenant_id,
        userId,
        action: 'CREATE',
        resourceType: 'Student',
        resourceId: student.id,
        changes: {
          firstName: first_name,
          lastName: last_name,
          admissionNumber: admission_number,
        },
      });

      return student;
    });
  }

  async findAll(options?: FindAllOptions) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: options?.userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id)
      throw new DomainException(
        ErrorCode.TENANT_NOT_FOUND,
        'User tenant not found',
      );

    const { search, status, classId, page = 1, limit = 20 } = options || {};
    const where: Prisma.studentsWhereInput = {
      tenant_id: user.tenant_id,
      deleted_at: null,
    };

    if (search) {
      where.OR = [
        { first_name: { contains: search, mode: 'insensitive' } },
        { last_name: { contains: search, mode: 'insensitive' } },
        { admission_number: { contains: search, mode: 'insensitive' } },
      ];
    }
    if (status) where.current_status = status;
    if (classId) {
      where.student_enrollments = {
        some: { class_sections: { class_id: classId }, status: 'active' },
      };
    }

    const [students, total] = await Promise.all([
      this.prisma.students.findMany({
        where,
        include: {
          student_enrollments: {
            where: { status: 'active' },
            include: { class_sections: { include: { classes: true } } },
          },
          student_medical_records: true,
          student_guardians: { include: { guardians: true } },
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { admission_number: 'asc' },
      }),
      this.prisma.students.count({ where }),
    ]);

    return {
      data: students,
      meta: { total, page, limit, hasMore: page * limit < total },
    };
  }

  async findOne(id: string, userId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id)
      throw new DomainException(
        ErrorCode.TENANT_NOT_FOUND,
        'User tenant not found',
      );

    const student = await this.prisma.students.findFirst({
      where: { id, tenant_id: user.tenant_id, deleted_at: null },
      include: {
        student_medical_records: true,
        student_guardians: { include: { guardians: true } },
        student_enrollments: {
          include: { class_sections: { include: { classes: true } } },
        },
      },
    });

    if (!student)
      throw new DomainException(
        ErrorCode.STUDENT_NOT_FOUND,
        'Student not found',
        { studentId: id },
      );
    return student;
  }

  async update(id: string, data: Prisma.studentsUpdateInput, userId: string) {
    await this.findOne(id, userId);
    return this.prisma.students.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async updateStatus(id: string, status: string, userId: string) {
    await this.findOne(id, userId);
    return this.prisma.students.update({
      where: { id },
      data: { current_status: status, updated_at: new Date() },
    });
  }

  async remove(id: string, userId: string) {
    await this.findOne(id, userId);
    return this.prisma.students.update({
      where: { id },
      data: { deleted_at: new Date(), updated_at: new Date() },
    });
  }

  async getStats(userId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!user?.tenant_id)
      throw new DomainException(
        ErrorCode.TENANT_NOT_FOUND,
        'User tenant not found',
      );

    const [total, active, suspended, newThisMonth] = await Promise.all([
      this.prisma.students.count({
        where: { tenant_id: user.tenant_id, deleted_at: null },
      }),
      this.prisma.students.count({
        where: {
          tenant_id: user.tenant_id,
          current_status: 'active',
          deleted_at: null,
        },
      }),
      this.prisma.students.count({
        where: {
          tenant_id: user.tenant_id,
          current_status: 'suspended',
          deleted_at: null,
        },
      }),
      this.prisma.students.count({
        where: {
          tenant_id: user.tenant_id,
          created_at: {
            gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
          },
          deleted_at: null,
        },
      }),
    ]);

    return {
      total,
      active,
      suspended,
      newThisMonth,
      inactive: total - active - suspended,
    };
  }

  async bulkImport(students: unknown[], tenantId: string, userId: string) {
    let successful = 0;
    let failed = 0;
    for (const s of students as Record<string, unknown>[]) {
      try {
        await this.create(
          { ...s, tenant_id: tenantId } as unknown as CreateStudentDto,
          userId,
        );
        successful++;
      } catch {
        failed++;
      }
    }
    return { successful, failed, context: { tenantId, userId } };
  }
}
