import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { deleteProgramSafely } from './academic-delete-guard';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';
import { resolveProgramOrganization } from './program-organization-scope.helper';
import {
  assertScopeCoversOrganization,
  requiredOrganizationRecordScopeWhere,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';
import { PROGRAM_READ_ROLES } from './programs-policy.roles';
import { listProgramsPage } from './programs-list-page.helper';
import { requireCallerId } from './require-caller-id.helper';
import type { AcademicListPage } from './dto/academic-list-page.dto';

@Injectable()
export class ProgramsService {
  constructor(private prisma: PrismaService) {}
  async create(userId: string, data: Prisma.programsUncheckedCreateInput) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: requireCallerId(userId, BadRequestException) },
      select: { tenant_id: true },
    });
    if (!user || !user.tenant_id) {
      throw new BadRequestException(
        'User not found or not associated with a tenant',
      );
    }
    const organization_id = await resolveProgramOrganization(
      this.prisma,
      user.tenant_id,
      userId,
      data.organization_id,
      ['admin'],
    );
    return this.prisma.programs.create({
      data: {
        ...data,
        tenant_id: user.tenant_id,
        organization_id: organization_id,
      },
    });
  }

  async findAll(
    userId: string,
    organizationId?: string,
    page: AcademicListPage = {},
  ) {
    // No caller id: refuse before the lookup (Prisma rejects an undefined key).
    const user = userId
      ? await this.prisma.profiles.findUnique({
          where: { id: userId },
          select: { tenant_id: true },
        })
      : null;
    if (!user || !user.tenant_id) {
      throw new BadRequestException(
        'User not found or not associated with a tenant',
      );
    }
    const effectiveOrganizationId = await resolveProgramOrganization(
      this.prisma,
      user.tenant_id,
      userId,
      organizationId,
      PROGRAM_READ_ROLES,
    );
    return listProgramsPage(
      this.prisma,
      { tenant_id: user.tenant_id, organization_id: effectiveOrganizationId },
      page,
    );
  }
  async getEnrollmentCounts(userId: string): Promise<Record<string, number>> {
    const user = await this.prisma.profiles.findUnique({
      where: { id: requireCallerId(userId, BadRequestException) },
      select: { tenant_id: true },
    });

    if (!user || !user.tenant_id) {
      throw new BadRequestException(
        'User not found or not associated with a tenant',
      );
    }

    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      user.tenant_id,
      userId,
      ['admin', 'principal', 'owner'],
    );

    const grouped = await this.prisma.student_program_enrollments.groupBy({
      by: ['program_id'],
      // The program-enrollment history survives student soft-delete. Scope the
      // active count through the live student or withdrawn students inflate
      // both the per-program column and the Total Enrollments dashboard card.
      where: {
        tenant_id: user.tenant_id,
        status: 'active',
        students: { deleted_at: null },
        ...(scope.tenantWide
          ? {}
          : {
              programs: {
                organization_id: { in: scope.organizationIds },
              },
            }),
      },
      _count: { _all: true },
    });

    return grouped.reduce<Record<string, number>>((acc, row) => {
      acc[row.program_id] = row._count._all;
      return acc;
    }, {});
  }

  async findOne(id: string, tenantId: string, actorUserId: string) {
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      actorUserId,
      PROGRAM_READ_ROLES,
    );
    const program = await this.prisma.programs.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        ...requiredOrganizationRecordScopeWhere(scope),
      },
    });
    if (!program) {
      throw new NotFoundException('Program not found');
    }
    return program;
  }

  async update(
    id: string,
    tenantId: string,
    data: Prisma.programsUncheckedUpdateInput,
    actorUserId: string,
  ) {
    const existing = await this.prisma.programs.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException('Program not found');
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin'],
    );
    assertScopeCoversOrganization(
      scope,
      existing.organization_id,
      'the program school',
    );
    await assertOrganizationInTenant(
      this.prisma,
      tenantId,
      typeof data.organization_id === 'string'
        ? data.organization_id
        : existing.organization_id,
      actorUserId,
      ['admin'],
    );
    return this.prisma.programs.update({
      where: { id, tenant_id: tenantId },
      data,
    });
  }

  async remove(id: string, tenantId: string, actorUserId: string) {
    const existing = await this.prisma.programs.findFirst({
      where: { id, tenant_id: tenantId },
      select: { organization_id: true },
    });
    if (!existing) throw new NotFoundException('Program not found');
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin'],
    );
    assertScopeCoversOrganization(
      scope,
      existing.organization_id,
      'the program school',
    );
    return deleteProgramSafely(this.prisma, id, tenantId);
  }
}
