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
  assertNoSelfAppointment,
  assertResearchProjectUpdate,
} from './research-project-appointment.helper';
import {
  assertResearchProjectOrganization,
  assertResearchStaffInOrganization,
  RESEARCH_PROJECT_READ_ROLES,
  RESEARCH_PROJECT_WRITE_ROLES,
  researchProjectScopeWhere,
  resolveResearchProjectScope,
  resolveResearchProjectTenant,
} from './research-project-organization-scope.helper';
import type { AcademicListPage } from './dto/academic-list-page.dto';
import { listResearchProjectsPage } from './research-projects-page.helper';

@Injectable()
export class ResearchProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string, page: AcademicListPage = {}) {
    const tenantId = await resolveResearchProjectTenant(this.prisma, userId);
    const scope = await resolveResearchProjectScope(
      this.prisma,
      tenantId,
      userId,
      RESEARCH_PROJECT_READ_ROLES,
    );
    return listResearchProjectsPage(
      this.prisma,
      tenantId,
      researchProjectScopeWhere(scope),
      page,
    );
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
    await assertNoSelfAppointment(this.prisma, tenantId, userId, [
      dto.supervisor_id,
      dto.co_supervisor_id,
    ]);

    const programme = await this.prisma.academic_programs.findFirst({
      where: {
        id: dto.academic_program_id,
        tenant_id: tenantId,
        academic_departments: {
          is: {
            tenant_id: tenantId,
            faculties: {
              is: {
                tenant_id: tenantId,
                organization_id: enrollment.organizationId,
              },
            },
          },
        },
      },
      select: { id: true },
    });
    if (!programme) throw new NotFoundException('Academic programme not found');
    return this.prisma.research_projects.create({
      data: {
        tenant_id: tenantId,
        academic_program_id: programme.id,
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
        supervisor_id: true,
        co_supervisor_id: true,
        student_program_enrollments: {
          select: { programs: { select: { organization_id: true } } },
        },
      },
    });
    if (!existing) {
      throw new NotFoundException('Research project not found');
    }
    await assertResearchProjectUpdate(
      this.prisma,
      { tenantId, actorId: userId, scope },
      existing,
      dto,
    );
    return this.prisma.research_projects.update({
      where: { id, tenant_id: tenantId },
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
