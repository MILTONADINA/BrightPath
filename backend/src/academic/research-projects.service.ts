import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateResearchProjectDto,
  UpdateResearchProjectDto,
} from './dto/research-project.dto';
import { assertLiveProgramEnrollment } from './research-project-enrollment-guard';
import { deleteResearchProject } from './research-project-delete.helper';
import { academicCalendarDate } from './academic-calendar-day.helper';
import {
  assertResearchProjectOrganization,
  assertResearchStaffInOrganization,
  RESEARCH_PROJECT_READ_ROLES,
  RESEARCH_PROJECT_WRITE_ROLES,
  researchProjectScopeWhere,
  resolveResearchProjectScope,
  resolveResearchProjectTenant,
} from './research-project-organization-scope.helper';
import {
  RESEARCH_PROJECT_RELATIONS,
  researchProjectReadWhere,
  shapeResearchProject,
} from './research-project-read-shape.helper';

@Injectable()
export class ResearchProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string) {
    const tenantId = await resolveResearchProjectTenant(this.prisma, userId);
    const scope = await resolveResearchProjectScope(
      this.prisma,
      tenantId,
      userId,
      RESEARCH_PROJECT_READ_ROLES,
    );
    const rows = await this.prisma.research_projects.findMany({
      where: researchProjectReadWhere(
        tenantId,
        researchProjectScopeWhere(scope),
      ),
      include: RESEARCH_PROJECT_RELATIONS,
      orderBy: { created_at: 'desc' },
      take: 200,
    });
    return rows.map((r) => shapeResearchProject(r, tenantId));
  }

  async create(userId: string, dto: CreateResearchProjectDto) {
    const tenantId = await resolveResearchProjectTenant(this.prisma, userId);
    const scope = await resolveResearchProjectScope(
      this.prisma,
      tenantId,
      userId,
      RESEARCH_PROJECT_WRITE_ROLES,
    );

    // Tenant-scope the parent enrollment: callers must not attach a project to
    // another tenant's program enrollment by passing a foreign id. Filtering
    // the related tombstone also stops assigning new work to a withdrawn child.
    const enrollment = await assertLiveProgramEnrollment(
      this.prisma,
      tenantId,
      dto.student_program_enrollment_id,
    );
    assertResearchProjectOrganization(scope, enrollment.organizationId);

    // Tenant-scope the (co-)supervisor staff FKs: a foreign staff id would
    // satisfy the DB FK (RLS bypassed) and leak cross-tenant staff PII once a
    // read includes the staff relation.
    await assertResearchStaffInOrganization(
      this.prisma,
      tenantId,
      dto.supervisor_id,
      enrollment.organizationId,
    );
    if (dto.co_supervisor_id) {
      await assertResearchStaffInOrganization(
        this.prisma,
        tenantId,
        dto.co_supervisor_id,
        enrollment.organizationId,
      );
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
        proposal_date: dto.proposal_date
          ? academicCalendarDate(dto.proposal_date, 'proposal_date')
          : null,
        keywords: dto.keywords ?? [],
      },
    });
  }

  async update(id: string, userId: string, dto: UpdateResearchProjectDto) {
    const tenantId = await resolveResearchProjectTenant(this.prisma, userId);
    const scope = await resolveResearchProjectScope(
      this.prisma,
      tenantId,
      userId,
      RESEARCH_PROJECT_WRITE_ROLES,
    );
    const existing = await this.prisma.research_projects.findFirst({
      where: { id, tenant_id: tenantId },
      select: {
        id: true,
        student_program_enrollment_id: true,
        student_program_enrollments: {
          select: { programs: { select: { organization_id: true } } },
        },
      },
    });
    if (!existing) {
      throw new NotFoundException('Research project not found');
    }
    let organizationId =
      existing.student_program_enrollments.programs.organization_id;
    assertResearchProjectOrganization(scope, organizationId);
    // Same tenant-scope guard as create: validate any client-supplied staff FK
    // before it reaches the DB (both are optional on update).
    // The portal always resends student_program_enrollment_id on edit. Only
    // re-anchor when it changes, and tenant-scope the target enrollment so a
    // caller cannot move a project onto another tenant's enrollment. The live
    // student predicate also blocks re-anchoring work to a withdrawn student.
    if (
      dto.student_program_enrollment_id &&
      dto.student_program_enrollment_id !==
        existing.student_program_enrollment_id
    ) {
      const enrollment = await assertLiveProgramEnrollment(
        this.prisma,
        tenantId,
        dto.student_program_enrollment_id,
      );
      organizationId = enrollment.organizationId;
      assertResearchProjectOrganization(scope, organizationId);
    }
    if (dto.supervisor_id) {
      await assertResearchStaffInOrganization(
        this.prisma,
        tenantId,
        dto.supervisor_id,
        organizationId,
      );
    }
    if (dto.co_supervisor_id) {
      await assertResearchStaffInOrganization(
        this.prisma,
        tenantId,
        dto.co_supervisor_id,
        organizationId,
      );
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
          ? academicCalendarDate(dto.proposal_date, 'proposal_date')
          : undefined,
        submission_date: dto.submission_date
          ? academicCalendarDate(dto.submission_date, 'submission_date')
          : undefined,
        keywords: dto.keywords,
        updated_at: new Date(),
      },
    });
  }

  async remove(id: string, userId: string) {
    const tenantId = await resolveResearchProjectTenant(this.prisma, userId);
    const scope = await resolveResearchProjectScope(
      this.prisma,
      tenantId,
      userId,
      RESEARCH_PROJECT_WRITE_ROLES,
    );
    await deleteResearchProject(this.prisma, {
      id,
      tenantId,
      userId,
      scopeWhere: researchProjectScopeWhere(scope),
    });
    return { success: true };
  }
}
