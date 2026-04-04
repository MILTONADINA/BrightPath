import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGuardianDto } from './dto/create-guardian.dto';
import { UpdateGuardianDto } from './dto/update-guardian.dto';
import { LinkGuardianToStudentDto } from './dto/link-guardian.dto';
import { Prisma } from '@prisma/client';

@Injectable()
export class GuardiansService {
  constructor(private prisma: PrismaService) {}

  async create(createGuardianDto: CreateGuardianDto, tenantId: string) {
    return this.prisma.guardians.create({
      data: {
        ...createGuardianDto,
        tenant_id: tenantId,
        updated_at: new Date(),
      },
    });
  }

  async findAll(tenantId: string, _organizationId?: string) {
    const where: Prisma.guardiansWhereInput = { tenant_id: tenantId };

    // Note: organization_id filter removed - field doesn't exist in guardians schema
    // If organization filtering is needed, use student_guardians -> students -> organization_id

    return this.prisma.guardians.findMany({
      where,
      include: {
        student_guardians: {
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
        },
        users: {
          select: {
            id: true,
            email: true,
          },
        },
      },
      orderBy: {
        created_at: 'desc',
      },
      take: 100,
    });
  }

  async findOne(id: string, tenantId: string) {
    const guardian = await this.prisma.guardians.findFirst({
      where: {
        id,
        tenant_id: tenantId,
      },
      include: {
        student_guardians: {
          include: {
            students: true,
          },
        },
        users: {
          select: {
            id: true,
            email: true,
            first_name: true,
            last_name: true,
          },
        },
      },
    });

    if (!guardian) {
      throw new NotFoundException(`Guardian with ID ${id} not found`);
    }

    return guardian;
  }

  async findByPhone(phone: string, tenantId: string) {
    return this.prisma.guardians.findFirst({
      where: {
        phone_primary: phone,
        tenant_id: tenantId,
      },
    });
  }

  async findByStudentId(studentId: string, tenantId: string) {
    return this.prisma.guardians.findMany({
      where: {
        tenant_id: tenantId,
        student_guardians: {
          some: {
            student_id: studentId,
          },
        },
      },
      include: {
        student_guardians: {
          where: {
            student_id: studentId,
          },
        },
      },
      take: 100,
    });
  }

  async update(
    id: string,
    tenantId: string,
    updateGuardianDto: UpdateGuardianDto,
  ) {
    // Verify guardian exists and belongs to tenant
    await this.findOne(id, tenantId);

    return this.prisma.guardians.update({
      where: { id },
      data: {
        ...updateGuardianDto,
        updated_at: new Date(),
      },
    });
  }

  async remove(id: string, tenantId: string) {
    // Verify guardian exists and belongs to tenant
    await this.findOne(id, tenantId);

    // Hard delete (schema doesn't support soft delete for guardians)
    // First remove all student_guardian links
    await this.prisma.student_guardians.deleteMany({
      where: { guardian_id: id },
    });

    return this.prisma.guardians.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  async linkToStudent(linkDto: LinkGuardianToStudentDto) {
    // Verify guardian exists
    const guardian = await this.findOne(linkDto.guardian_id, linkDto.tenant_id);
    if (!guardian) {
      throw new NotFoundException('Guardian not found');
    }

    // Verify student exists
    const student = await this.prisma.students.findFirst({
      where: {
        id: linkDto.student_id,
        tenant_id: linkDto.tenant_id,
      },
    });

    if (!student) {
      throw new NotFoundException('Student not found');
    }

    // Check if link already exists
    const existingLink = await this.prisma.student_guardians.findFirst({
      where: {
        student_id: linkDto.student_id,
        guardian_id: linkDto.guardian_id,
      },
    });

    if (existingLink) {
      throw new BadRequestException(
        'Guardian is already linked to this student',
      );
    }

    // If setting as primary contact, remove primary from other guardians for this student
    if (linkDto.is_primary_contact) {
      await this.prisma.student_guardians.updateMany({
        where: {
          student_id: linkDto.student_id,
          is_primary_contact: true,
        },
        data: {
          is_primary_contact: false,
        },
      });
    }

    return this.prisma.student_guardians.create({
      data: {
        ...linkDto,
        updated_at: new Date(),
      },
    });
  }

  async unlinkFromStudent(
    studentId: string,
    guardianId: string,
    tenantId: string,
  ) {
    const link = await this.prisma.student_guardians.findFirst({
      where: {
        student_id: studentId,
        guardian_id: guardianId,
        tenant_id: tenantId,
      },
    });

    if (!link) {
      throw new NotFoundException(
        'Link between student and guardian not found',
      );
    }

    return this.prisma.student_guardians.deleteMany({
      where: { id: link.id, tenant_id: tenantId },
    });
  }

  async updateStudentGuardianLink(
    linkId: string,
    tenantId: string,
    updateData: Partial<LinkGuardianToStudentDto>,
  ) {
    const link = await this.prisma.student_guardians.findFirst({
      where: {
        id: linkId,
        tenant_id: tenantId,
      },
    });

    if (!link) {
      throw new NotFoundException('Guardian-student link not found');
    }

    // If setting as primary contact, remove primary from others
    if (updateData.is_primary_contact) {
      await this.prisma.student_guardians.updateMany({
        where: {
          student_id: link.student_id,
          is_primary_contact: true,
          id: { not: linkId },
        },
        data: {
          is_primary_contact: false,
        },
      });
    }

    return this.prisma.student_guardians.update({
      where: { id: linkId },
      data: {
        ...updateData,
        updated_at: new Date(),
      },
    });
  }
}
