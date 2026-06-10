import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGuardianDto } from './dto/create-guardian.dto';
import { UpdateGuardianDto } from './dto/update-guardian.dto';
import { LinkGuardianToStudentDto } from './dto/link-guardian.dto';
import { Prisma } from '@prisma/client';
import { GuardiansLinksService } from './guardians-links.service';

@Injectable()
export class GuardiansService {
  constructor(
    private prisma: PrismaService,
    private linksService: GuardiansLinksService,
  ) {}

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
        users: { select: { id: true, email: true } },
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async findOne(id: string, tenantId: string) {
    const guardian = await this.prisma.guardians.findFirst({
      where: { id, tenant_id: tenantId },
      include: {
        student_guardians: { include: { students: true } },
        users: {
          select: { id: true, email: true, first_name: true, last_name: true },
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
      where: { phone_primary: phone, tenant_id: tenantId },
    });
  }

  async findByStudentId(studentId: string, tenantId: string) {
    return this.prisma.guardians.findMany({
      where: {
        tenant_id: tenantId,
        student_guardians: { some: { student_id: studentId } },
      },
      include: {
        student_guardians: { where: { student_id: studentId } },
      },
      take: 100,
    });
  }

  async update(
    id: string,
    tenantId: string,
    updateGuardianDto: UpdateGuardianDto,
  ) {
    await this.findOne(id, tenantId);
    return this.prisma.guardians.update({
      where: { id },
      data: { ...updateGuardianDto, updated_at: new Date() },
    });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    await this.prisma.student_guardians.deleteMany({
      where: { guardian_id: id },
    });
    return this.prisma.guardians.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  // ── Delegated to GuardiansLinksService ──

  linkToStudent(linkDto: LinkGuardianToStudentDto) {
    return this.linksService.linkToStudent(linkDto);
  }

  unlinkFromStudent(studentId: string, guardianId: string, tenantId: string) {
    return this.linksService.unlinkFromStudent(studentId, guardianId, tenantId);
  }

  updateStudentGuardianLink(
    linkId: string,
    tenantId: string,
    updateData: Partial<LinkGuardianToStudentDto>,
  ) {
    return this.linksService.updateStudentGuardianLink(
      linkId,
      tenantId,
      updateData,
    );
  }

  findStudentsByGuardian(guardianId: string, tenantId: string) {
    return this.linksService.findStudentsByGuardian(guardianId, tenantId);
  }

  deleteLinkById(linkId: string, tenantId: string) {
    return this.linksService.deleteLinkById(linkId, tenantId);
  }
}
