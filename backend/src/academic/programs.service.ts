import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertNoProgramDependents } from './academic-delete-guard';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';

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

    // Get organization_id from the first organization in the tenant if not
    // provided. R42-02: when the client DOES supply organization_id, validate it
    // belongs to the caller's tenant (Prisma bypasses RLS) before the write —
    // otherwise the program row references a foreign tenant's organization.
    let organization_id = data.organization_id;
    if (!organization_id) {
      const org = await this.prisma.organizations.findFirst({
        where: { tenant_id: user.tenant_id },
        select: { id: true },
      });
      if (!org) {
        throw new BadRequestException(
          'Organization ID is required and could not be resolved.',
        );
      }
      organization_id = org.id;
    } else {
      await assertOrganizationInTenant(
        this.prisma,
        user.tenant_id,
        organization_id,
      );
    }

    return this.prisma.programs.create({
      data: {
        ...data,
        tenant_id: user.tenant_id,
        organization_id: organization_id,
      },
    });
  }

  async findAll(userId: string) {
    const user = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });

    if (!user || !user.tenant_id) {
      throw new BadRequestException(
        'User not found or not associated with a tenant',
      );
    }

    return this.prisma.programs.findMany({
      where: {
        tenant_id: user.tenant_id,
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
  ) {
    await this.findOne(id, tenantId);
    // R98: mirror the create-path R42-02 FK invariant on the update path — a
    // PATCH could otherwise re-point organization_id at another tenant's org
    // (Prisma bypasses RLS; the FK only requires the org to exist in SOME
    // tenant). No-op when organization_id is omitted.
    if (typeof data.organization_id === 'string') {
      await assertOrganizationInTenant(
        this.prisma,
        tenantId,
        data.organization_id,
      );
    }
    return this.prisma.programs.update({ where: { id }, data });
  }

  async remove(id: string, tenantId: string) {
    await this.findOne(id, tenantId);
    // R9-10-sib: programs is hard-delete only and student_program_enrollments
    // (GPA/registration, itself a cascade parent) plus competency_units all
    // Cascade — block the wipe when real academic dependents exist.
    await assertNoProgramDependents(this.prisma, id, tenantId);
    return this.prisma.programs.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }
}
