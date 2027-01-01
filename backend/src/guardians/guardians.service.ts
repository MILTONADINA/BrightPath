import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGuardianDto } from './dto/create-guardian.dto';
import { UpdateGuardianDto } from './dto/update-guardian.dto';
import { LinkGuardianToStudentDto } from './dto/link-guardian.dto';
import { GuardiansLinksService } from './guardians-links.service';
import { GUARDIAN_SAFE_SELECT } from './guardians.selects';
import { resolveGuardianListScope } from './guardians-org-scope.helper';
import { PaginationQueryDto } from '../common/dto/pagination.dto';
import { listGuardianPage } from './guardians-list-page.helper';
import type {
  ActorOrganizationScope,
  ActorRoleRow,
} from '../common/organization-scope.helper';
import {
  assertGuardianMutationScope,
  assertGuardianStudentReadAccess,
  guardianCreateData,
  guardianDetailSelect,
  guardianReadWhere,
  guardianUpdateData,
  requireGuardianScope,
} from './guardians-access.helper';
import { bumpGuardianRelationshipEnd } from './guardian-authority-bump.helper';
import { refuseLinkedGuardian } from './guardian-review-required';

@Injectable()
export class GuardiansService {
  constructor(
    private prisma: PrismaService,
    private linksService: GuardiansLinksService,
  ) {}

  async create(
    dto: CreateGuardianDto,
    tenantId: string,
    scope?: ActorOrganizationScope,
  ) {
    if (!requireGuardianScope(scope).tenantWide) {
      throw new ForbiddenException('Tenant-wide guardian creation is required');
    }
    return this.prisma.guardians.create({
      data: guardianCreateData(dto, tenantId),
    });
  }

  async findAll(
    tenantId: string,
    organizationId: string | undefined,
    query: PaginationQueryDto = {},
    scope?: ActorOrganizationScope,
  ) {
    const listScope = await resolveGuardianListScope(
      this.prisma,
      tenantId,
      organizationId,
      scope,
    );
    return listGuardianPage(this.prisma, listScope, query);
  }

  async findOne(id: string, tenantId: string, scope?: ActorOrganizationScope) {
    const guardian = await this.prisma.guardians.findFirst({
      where: { id, ...guardianReadWhere(tenantId, scope) },
      select: guardianDetailSelect(tenantId, scope),
    });

    if (!guardian) {
      throw new NotFoundException(`Guardian with ID ${id} not found`);
    }

    return guardian;
  }

  async findByPhone(
    phone: string,
    tenantId: string,
    scope?: ActorOrganizationScope,
  ) {
    return this.prisma.guardians.findFirst({
      where: { phone_primary: phone, ...guardianReadWhere(tenantId, scope) },
      select: GUARDIAN_SAFE_SELECT,
    });
  }

  async findByStudentId(
    studentId: string,
    tenantId: string,
    actorUserId: string,
    roleRows: readonly ActorRoleRow[],
  ) {
    await assertGuardianStudentReadAccess(
      this.prisma,
      tenantId,
      actorUserId,
      roleRows,
      studentId,
    );
    return this.prisma.guardians.findMany({
      where: {
        tenant_id: tenantId,
        student_guardians: {
          some: { student_id: studentId, tenant_id: tenantId },
        },
      },
      select: {
        ...GUARDIAN_SAFE_SELECT,
        student_guardians: {
          where: { student_id: studentId, tenant_id: tenantId },
          select: {
            id: true,
            relationship: true,
            is_primary_contact: true,
            is_emergency_contact: true,
            student_id: true,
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
    scope?: ActorOrganizationScope,
  ) {
    await assertGuardianMutationScope(this.prisma, id, tenantId, scope);
    return this.prisma.guardians.update({
      where: { id, tenant_id: tenantId },
      data: guardianUpdateData(updateGuardianDto),
    });
  }

  async remove(id: string, tenantId: string, scope?: ActorOrganizationScope) {
    await assertGuardianMutationScope(this.prisma, id, tenantId, scope);
    return this.prisma.$transaction(async (tx) => {
      await refuseLinkedGuardian(tx, id, tenantId);
      await bumpGuardianRelationshipEnd(tx, tenantId, id);
      return tx.guardians.deleteMany({ where: { id, tenant_id: tenantId } });
    });
  }

  linkToStudent(
    linkDto: LinkGuardianToStudentDto,
    scope?: ActorOrganizationScope,
    actor?: string,
  ) {
    return this.linksService.linkToStudent(linkDto, scope, actor);
  }

  unlinkFromStudent(
    studentId: string,
    guardianId: string,
    tenantId: string,
    scope?: ActorOrganizationScope,
  ) {
    return this.linksService.unlinkFromStudent(
      studentId,
      guardianId,
      tenantId,
      scope,
    );
  }

  updateStudentGuardianLink(
    linkId: string,
    tenantId: string,
    updateData: Partial<LinkGuardianToStudentDto>,
    scope?: ActorOrganizationScope,
  ) {
    return this.linksService.updateStudentGuardianLink(
      linkId,
      tenantId,
      updateData,
      scope,
    );
  }

  findStudentsByGuardian(
    id: string,
    tenantId: string,
    scope?: ActorOrganizationScope,
  ) {
    return this.linksService.findStudentsByGuardian(id, tenantId, scope);
  }

  deleteLinkById(
    linkId: string,
    tenantId: string,
    scope?: ActorOrganizationScope,
  ) {
    return this.linksService.deleteLinkById(linkId, tenantId, scope);
  }
}
