import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LinkGuardianToStudentDto } from './dto/link-guardian.dto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  guardianStudentLinkWhere,
  guardianTargetStudentWhere,
} from './guardians-access.helper';

/**
 * GuardiansLinksService — student-guardian link operations split from GuardiansService.
 */
@Injectable()
export class GuardiansLinksService {
  constructor(private prisma: PrismaService) {}

  async linkToStudent(
    linkDto: LinkGuardianToStudentDto,
    scope?: ActorOrganizationScope,
  ) {
    // tenant_id is server-derived: the controller always overwrites it from
    // req.user.tenant_id before calling. The DTO field is @IsOptional (so the
    // client may omit it), so narrow it to a non-undefined string here and
    // fail closed if the tenant context is somehow missing.
    const tenantId = linkDto.tenant_id;
    if (!tenantId) {
      throw new ForbiddenException(
        'User not found or not associated with a tenant',
      );
    }

    const student = await this.prisma.students.findFirst({
      where: {
        id: linkDto.student_id,
        ...guardianTargetStudentWhere(tenantId, scope),
      },
      select: { id: true },
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    const guardian = await this.prisma.guardians.findFirst({
      where: { id: linkDto.guardian_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!guardian) throw new NotFoundException('Guardian not found');

    const existingLink = await this.prisma.student_guardians.findFirst({
      where: {
        student_id: linkDto.student_id,
        guardian_id: linkDto.guardian_id,
        tenant_id: tenantId,
      },
    });
    if (existingLink) {
      throw new BadRequestException(
        'Guardian is already linked to this student',
      );
    }

    // R9-14: demote the existing primary contact + create the new link
    // atomically. Outside a transaction, a failing create (FK error, unique
    // collision, dropped connection) commits the demotion and leaves the student
    // with zero primary contacts. Same demote-then-write shape as the enrollment
    // fix (R9-09).
    return this.prisma.$transaction(async (tx) => {
      if (linkDto.is_primary_contact) {
        await tx.student_guardians.updateMany({
          where: {
            student_id: linkDto.student_id,
            tenant_id: tenantId,
            is_primary_contact: true,
          },
          data: { is_primary_contact: false },
        });
      }

      return tx.student_guardians.create({
        data: { ...linkDto, tenant_id: tenantId, updated_at: new Date() },
      });
    });
  }

  async unlinkFromStudent(
    studentId: string,
    guardianId: string,
    tenantId: string,
    scope?: ActorOrganizationScope,
  ) {
    const link = await this.prisma.student_guardians.findFirst({
      where: {
        student_id: studentId,
        guardian_id: guardianId,
        ...guardianStudentLinkWhere(tenantId, scope),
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

  /** List only linked students whose school this route may read. */
  async findStudentsByGuardian(
    guardianId: string,
    tenantId: string,
    scope?: ActorOrganizationScope,
  ) {
    return this.prisma.student_guardians.findMany({
      where: {
        guardian_id: guardianId,
        ...guardianStudentLinkWhere(tenantId, scope),
      },
      include: {
        students: {
          // R103: TEACHER-reachable roster — omit date_of_birth/gender (PII),
          // matching every sibling student-link projection; the full student
          // row stays on the access-controlled detail path (GET /students/:id).
          select: {
            id: true,
            admission_number: true,
            first_name: true,
            last_name: true,
            current_status: true,
          },
        },
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  /**
   * Delete a single guardian-student link by its primary id, tenant-scoped.
   */
  async deleteLinkById(
    linkId: string,
    tenantId: string,
    scope?: ActorOrganizationScope,
  ) {
    const link = await this.prisma.student_guardians.findFirst({
      where: { id: linkId, ...guardianStudentLinkWhere(tenantId, scope) },
    });
    if (!link) {
      throw new NotFoundException('Guardian-student link not found');
    }
    return this.prisma.student_guardians.deleteMany({
      where: { id: linkId, tenant_id: tenantId },
    });
  }

  async updateStudentGuardianLink(
    linkId: string,
    tenantId: string,
    updateData: Partial<LinkGuardianToStudentDto>,
    scope?: ActorOrganizationScope,
  ) {
    const link = await this.prisma.student_guardians.findFirst({
      where: { id: linkId, ...guardianStudentLinkWhere(tenantId, scope) },
    });
    if (!link) {
      throw new NotFoundException('Guardian-student link not found');
    }

    // R9-14 (sibling): same non-atomic demote-then-write as linkToStudent. A
    // failing update after the demote would leave the student with no primary
    // contact, so wrap both writes in one transaction.
    return this.prisma.$transaction(async (tx) => {
      if (updateData.is_primary_contact) {
        await tx.student_guardians.updateMany({
          where: {
            student_id: link.student_id,
            tenant_id: tenantId,
            is_primary_contact: true,
            id: { not: linkId },
          },
          data: { is_primary_contact: false },
        });
      }

      return tx.student_guardians.update({
        where: { id: linkId },
        data: { ...updateData, updated_at: new Date() },
      });
    });
  }
}
