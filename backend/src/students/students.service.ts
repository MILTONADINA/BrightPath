import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { CreateStudentDto } from './dto/create-student.dto';

interface FindAllOptions {
  userId: string;
  search?: string;
  status?: string;
  classId?: string;
  page?: number;
  limit?: number;
}

@Injectable()
export class StudentsService {
  constructor(private prisma: PrismaService) {}

  async create(data: CreateStudentDto, userId: string) {
    // Look up tenant from user if not explicitly provided
    let tenant_id = data.tenant_id;
    let organization_id = data.organization_id;

    if (!tenant_id && userId) {
      const user = await this.prisma.public_users.findUnique({
        where: { id: userId },
      });
      tenant_id = user?.tenant_id ?? '';
    }

    if (!tenant_id) {
      throw new BadRequestException('Tenant ID is required to create student');
    }

    // Resolve organization_id if not provided
    if (!organization_id) {
      const org = await this.prisma.organizations.findFirst({
        where: { tenant_id },
        select: { id: true },
      });
      if (!org) {
        throw new BadRequestException(
          'Organization ID is required and could not be resolved.',
        );
      }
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
      // nationality,
      // national_id,
      // email,
      // phone,
      special_needs,
      enrollment_date,
      // Guardian fields (structured)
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
      // Medical fields (structured)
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
      // Academic assignment
      class_section_id,
      academic_year_id,
    } = data;

    return this.prisma.$transaction(async (tx) => {
      // 1. Create Student
      const student = await tx.students.create({
        data: {
          first_name,
          middle_name: middle_name || null,
          last_name,
          preferred_name: preferred_name || null,
          admission_number,
          date_of_birth: new Date(date_of_birth),
          gender: gender as string,
          // nationality: nationality || null,
          // national_id: national_id || null,
          special_needs: special_needs || null,
          enrollment_date: new Date(enrollment_date),
          tenant_id: tenant_id as string,
          organization_id: organization_id as string,
        },
      });

      // Update email and phone using raw query to bypass potential stale Prisma Client types
      // if (email || phone) {
      //   await tx.$executeRaw`UPDATE students SET email = ${email || null}, phone = ${phone || null} WHERE id = ${student.id}::uuid`;
      // }

      // 2. Handle Guardian (Structured)
      if (guardian_first_name && guardian_last_name) {
        // Check if guardian exists by phone or email to avoid duplicates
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

        // Link Student and Guardian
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

      // 3. Handle Medical Records (Structured)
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

      // 4. Handle Enrollment
      if (class_section_id && academic_year_id) {
        // Fetch class to get grade_level_id
        const classSection = await tx.classes.findUnique({
          where: { id: class_section_id },
        });
        const gradeLevelId =
          classSection?.grade_level_id ||
          '00000000-0000-0000-0000-000000000000';

        await tx.student_enrollments.create({
          data: {
            student_id: student.id,
            class_id: class_section_id,
            academic_year_id: academic_year_id,
            grade_level_id: gradeLevelId,
            status: 'active',
            enrollment_date: new Date(),
            tenant_id,
          },
        });
      }

      // Return the created student with relations
      return student;
    });
  }

  async findAll(options?: FindAllOptions) {
    // Get user's tenant_id
    const user = await this.prisma.public_users.findUnique({
      where: { id: options?.userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new BadRequestException('User tenant not found');
    }

    const { search, status, classId, page = 1, limit = 20 } = options || {};

    // Build where condition
    const where: Prisma.studentsWhereInput = {
      tenant_id: user.tenant_id,
      deleted_at: null, // Exclude soft-deleted
    };

    // Add search filter
    if (search) {
      where.OR = [
        { first_name: { contains: search, mode: 'insensitive' } },
        { last_name: { contains: search, mode: 'insensitive' } },
        { admission_number: { contains: search, mode: 'insensitive' } },
      ];
    }

    // Add status filter
    if (status) {
      where.current_status = status;
    }

    // Add class filter
    if (classId) {
      where.student_enrollments = {
        some: {
          class_id: classId,
          status: 'active',
        },
      };
    }

    // Get paginated results
    const [students, total] = await Promise.all([
      this.prisma.students.findMany({
        where,
        include: {
          student_enrollments: {
            where: { status: 'active' },
            include: {
              classes: true,
            },
          },
          student_medical_records: true,
          student_guardians: {
            include: {
              guardians: true,
            },
          },
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { admission_number: 'asc' },
      }),
      this.prisma.students.count({ where }),
    ]);

    return {
      data: students,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
        hasNextPage: page * limit < total,
        hasPreviousPage: page > 1,
      },
    };
  }

  async findOne(id: string, userId: string) {
    // Get user's tenant_id for security
    const user = await this.prisma.public_users.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new BadRequestException('User tenant not found');
    }

    const student = await this.prisma.students.findFirst({
      where: { 
        id, 
        tenant_id: user.tenant_id,
        deleted_at: null,
      },
      include: {
        student_medical_records: true,
        student_guardians: {
          include: {
            guardians: true,
          },
        },
        student_enrollments: {
          include: {
            classes: true,
          },
        },
      },
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    return student;
  }

  async update(id: string, data: Prisma.studentsUpdateInput, userId: string) {
    // Verify ownership and tenant
    await this.findOne(id, userId);

    return this.prisma.students.update({
      where: { id },
      data: {
        ...data,
        updated_at: new Date(),
      },
    });
  }

  async updateStatus(id: string, status: string, userId: string) {
    // Verify ownership and tenant
    await this.findOne(id, userId);

    return this.prisma.students.update({
      where: { id },
      data: {
        current_status: status,
        updated_at: new Date(),
      },
    });
  }

  async remove(id: string, userId: string) {
    // Verify ownership and tenant
    await this.findOne(id, userId);

    // Soft delete by setting deleted_at
    return this.prisma.students.update({
      where: { id },
      data: {
        deleted_at: new Date(),
        updated_at: new Date(),
      },
    });
  }

  async getStats(userId: string) {
    // Get user's tenant_id
    const user = await this.prisma.public_users.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user?.tenant_id) {
      throw new BadRequestException('User tenant not found');
    }

    const [total, active, suspended, newThisMonth] = await Promise.all([
      // Total students
      this.prisma.students.count({
        where: { 
          tenant_id: user.tenant_id,
          deleted_at: null,
        },
      }),
      // Active students
      this.prisma.students.count({
        where: { 
          tenant_id: user.tenant_id,
          current_status: 'active',
          deleted_at: null,
        },
      }),
      // Suspended students
      this.prisma.students.count({
        where: { 
          tenant_id: user.tenant_id,
          current_status: 'suspended',
          deleted_at: null,
        },
      }),
      // New students this month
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
}
