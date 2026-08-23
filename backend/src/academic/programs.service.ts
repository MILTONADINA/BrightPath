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

@Injectable()
export class ProgramsService {
  constructor(private prisma: PrismaService) {}

  async create(userId: string, data: Prisma.programsUncheckedCreateInput) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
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
    );

    return this.prisma.programs.create({
      data: {
        ...data,
        tenant_id: user.tenant_id,
        organization_id: organization_id,
      },
    });
  }

  async findAll(userId: string, organizationId?: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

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
    );
    return this.prisma.programs.findMany({
      where: {
        tenant_id: user.tenant_id,
        organization_id: effectiveOrganizationId,
      },
      orderBy: {
        program_name: 'asc',
      },
      take: 100,
    });
  }

  /**
   * Active student enrollment counts keyed by program_id, tenant-scoped.
   * Powers the admin ProgramsManagement "Total Enrollments" stat and the
   * per-program count column. Resolves tenant from the caller (mirrors
   * findAll) so the body/query never supplies tenant_id. Returns a plain
   * Record<programId, count>; programs with no active enrollment are absent
   * (the client defaults missing keys to 0).
   */
  async getEnrollmentCounts(userId: string): Promise<Record<string, number>> {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user || !user.tenant_id) {
      throw new BadRequestException(
        'User not found or not associated with a tenant',
      );
    }

    const grouped = await this.prisma.student_program_enrollments.groupBy({
      by: ['program_id'],
      // The program-enrollment history survives student soft-delete. Scope the
      // active count through the live student or withdrawn students inflate
      // both the per-program column and the Total Enrollments dashboard card.
      where: {
        tenant_id: user.tenant_id,
        status: 'active',
        students: { deleted_at: null },
      },
      _count: { _all: true },
    });

    return grouped.reduce<Record<string, number>>((acc, row) => {
      acc[row.program_id] = row._count._all;
      return acc;
    }, {});
  }

  async findOne(id: string, tenantId: string) {
    const program = await this.prisma.programs.findFirst({
      where: { id, tenant_id: tenantId },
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
    const existing = await this.findOne(id, tenantId);
    // Mirror the create-path organization invariant on update: the effective
    // organization must belong to the tenant and the actor's school scope.
    await assertOrganizationInTenant(
      this.prisma,
      tenantId,
      typeof data.organization_id === 'string'
        ? data.organization_id
        : existing.organization_id,
      actorUserId,
    );
    return this.prisma.programs.update({ where: { id }, data });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    return deleteProgramSafely(this.prisma, id, tenantId);
  }
}
