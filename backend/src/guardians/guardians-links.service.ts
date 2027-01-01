import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { LinkGuardianToStudentDto } from './dto/link-guardian.dto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  createGuardianStudentLink,
  deleteGuardianStudentLink,
  unlinkGuardianStudentLink,
  updateGuardianStudentLink,
} from './guardians-links-concurrency.helper';
import { guardianStudentLinkWhere } from './guardians-access.helper';

/**
 * GuardiansLinksService — student-guardian link operations split from GuardiansService.
 */
@Injectable()
export class GuardiansLinksService {
  constructor(private prisma: PrismaService) {}

  async linkToStudent(
    linkDto: LinkGuardianToStudentDto,
    scope?: ActorOrganizationScope,
    actor?: string,
  ) {
    return createGuardianStudentLink(this.prisma, linkDto, scope, actor);
  }

  async unlinkFromStudent(
    studentId: string,
    guardianId: string,
    tenantId: string,
    scope?: ActorOrganizationScope,
  ) {
    return unlinkGuardianStudentLink(
      this.prisma,
      studentId,
      guardianId,
      tenantId,
      scope,
    );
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
    return deleteGuardianStudentLink(this.prisma, linkId, tenantId, scope);
  }

  async updateStudentGuardianLink(
    linkId: string,
    tenantId: string,
    updateData: Partial<LinkGuardianToStudentDto>,
    scope?: ActorOrganizationScope,
  ) {
    return updateGuardianStudentLink(
      this.prisma,
      linkId,
      tenantId,
      updateData,
      scope,
    );
  }
}
