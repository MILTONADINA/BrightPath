import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateResearchProjectDto,
  UpdateResearchProjectDto,
} from './dto/research-project.dto';

/**
 * Research Projects Service
 *
 * Backs the postgraduate research-project register surfaced on the academic
 * settings page. `tenant_id` is always derived from the caller's JWT (never the
 * request body); the parent enrollment AND both the supervisor and
 * co-supervisor are tenant-scoped (see `assertStaffInTenant`) so a caller
 * cannot attach a project to — or a foreign staff member onto — another
 * tenant's records.
 */
@Injectable()
export class ResearchProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException(
        'User not found or not associated with a tenant',
      );
    }
    return profile.tenant_id;
  }

  /**
   * Assert a (co-)supervisor staff member belongs to the caller's tenant
   * before writing the FK. `supervisor_id`/`co_supervisor_id` are client-
   * supplied FKs to the GLOBAL `staff` table; the Prisma DB role bypasses RLS,
   * so the DB FK alone would happily accept another tenant's staff id. Mirrors
   * `assertStudentInTenant` — a uniform 404 for both missing and foreign ids
   * (no cross-tenant existence oracle).
   */
  private async assertStaffInTenant(
    tenantId: string,
    staffId: string,
  ): Promise<void> {
    const found = await this.prisma.staff.findFirst({
      where: { id: staffId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!found) {
      throw new NotFoundException(`Staff member ${staffId} not found`);
    }
  }

  async findAll(userId: string) {
    const tenantId = await this.resolveTenant(userId);
    return this.prisma.research_projects.findMany({
      where: { tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: 200,
    });
  }

  async create(userId: string, dto: CreateResearchProjectDto) {
    const tenantId = await this.resolveTenant(userId);

    // Tenant-scope the parent enrollment: callers must not attach a project to
    // another tenant's program enrollment by passing a foreign id.
    const enrollment = await this.prisma.student_program_enrollments.findFirst({
      where: { id: dto.student_program_enrollment_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!enrollment) {
      throw new NotFoundException('Student program enrollment not found');
    }

    // Tenant-scope the (co-)supervisor staff FKs: a foreign staff id would
    // satisfy the DB FK (RLS bypassed) and leak cross-tenant staff PII once a
    // read includes the staff relation.
    await this.assertStaffInTenant(tenantId, dto.supervisor_id);
    if (dto.co_supervisor_id) {
      await this.assertStaffInTenant(tenantId, dto.co_supervisor_id);
    }

    return this.prisma.research_projects.create({
      data: {
        tenant_id: tenantId,
        student_program_enrollment_id: dto.student_program_enrollment_id,
        title: dto.title,
        abstract: dto.abstract ?? null,
        research_type: dto.research_type,
        supervisor_id: dto.supervisor_id,
        co_supervisor_id: dto.co_supervisor_id ?? null,
        status: dto.status ?? 'proposal',
        proposal_date: dto.proposal_date ? new Date(dto.proposal_date) : null,
        keywords: dto.keywords ?? [],
      },
    });
  }

  async update(id: string, userId: string, dto: UpdateResearchProjectDto) {
    const tenantId = await this.resolveTenant(userId);
    const existing = await this.prisma.research_projects.findFirst({
      where: { id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Research project not found');
    }

    // Same tenant-scope guard as create: validate any client-supplied staff FK
    // before it reaches the DB (both are optional on update).
    if (dto.supervisor_id) {
      await this.assertStaffInTenant(tenantId, dto.supervisor_id);
    }
    if (dto.co_supervisor_id) {
      await this.assertStaffInTenant(tenantId, dto.co_supervisor_id);
    }

    // The portal always resends student_program_enrollment_id on edit. Only
    // re-anchor when it changes, and tenant-scope the target enrollment so a
    // caller cannot move a project onto another tenant's enrollment.
    if (dto.student_program_enrollment_id) {
      const enrollment =
        await this.prisma.student_program_enrollments.findFirst({
          where: { id: dto.student_program_enrollment_id, tenant_id: tenantId },
          select: { id: true },
        });
      if (!enrollment) {
        throw new NotFoundException('Student program enrollment not found');
      }
    }

    return this.prisma.research_projects.update({
      where: { id },
      data: {
        student_program_enrollment_id: dto.student_program_enrollment_id,
        title: dto.title,
        abstract: dto.abstract,
        research_type: dto.research_type,
        supervisor_id: dto.supervisor_id,
        co_supervisor_id: dto.co_supervisor_id,
        status: dto.status,
        proposal_date: dto.proposal_date
          ? new Date(dto.proposal_date)
          : undefined,
        submission_date: dto.submission_date
          ? new Date(dto.submission_date)
          : undefined,
        keywords: dto.keywords,
        updated_at: new Date(),
      },
    });
  }

  async remove(id: string, userId: string) {
    const tenantId = await this.resolveTenant(userId);
    const result = await this.prisma.research_projects.deleteMany({
      where: { id, tenant_id: tenantId },
    });
    if (result.count === 0) {
      throw new NotFoundException('Research project not found');
    }
    return { success: true };
  }
}
