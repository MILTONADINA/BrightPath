import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateResearchProjectDto,
  UpdateResearchProjectDto,
} from './dto/research-project.dto';
import { IdKeysetQueryDto } from '../common/dto/id-keyset-query.dto';
import { findResearchProjectPage } from './research-project-page.helper';
import { assertLiveProgramEnrollment } from './research-project-enrollment-guard';
import {
  assertResearchProjectOrganization,
  assertResearchSupervisorsInOrganization,
  RESEARCH_PROJECT_READ_ROLES,
  RESEARCH_PROJECT_WRITE_ROLES,
  researchProjectScopeWhere,
  resolveResearchProjectScope,
  resolveResearchProjectTenant,
} from './research-project-organization-scope.helper';
import { shapeResearchProject } from './research-project-read-shape.helper';

@Injectable()
export class ResearchProjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string, query?: IdKeysetQueryDto) {
    const tenantId = await resolveResearchProjectTenant(this.prisma, userId);
    const scope = await resolveResearchProjectScope(
      this.prisma,
      tenantId,
      userId,
      RESEARCH_PROJECT_READ_ROLES,
    );
    const page = await findResearchProjectPage(
      this.prisma,
      { tenant_id: tenantId, ...researchProjectScopeWhere(scope) },
      query,
    );
    return { ...page, data: page.data.map((r) => shapeResearchProject(r)) };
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
    await assertResearchSupervisorsInOrganization(
      this.prisma,
      tenantId,
      enrollment.organizationId,
      [dto.supervisor_id, dto.co_supervisor_id],
    );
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
    // The school the project sits in NOW: the write predicate below uses it,
    // while `organizationId` may move to the re-anchor target for validation.
    const currentOrganizationId =
      existing.student_program_enrollments.programs.organization_id;
    let organizationId = currentOrganizationId;
    // Stored supervisors belong to the CURRENT school; a re-anchor that omits
    // them must still prove they sit in the target school.
    let supervisorIds: Array<string | null | undefined> = [
      dto.supervisor_id,
      dto.co_supervisor_id,
    ];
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
      if (organizationId !== currentOrganizationId) {
        supervisorIds = [
          dto.supervisor_id ?? existing.supervisor_id,
          dto.co_supervisor_id ?? existing.co_supervisor_id,
        ];
      }
    }
    await assertResearchSupervisorsInOrganization(
      this.prisma,
      tenantId,
      organizationId,
      supervisorIds,
    );
    return this.prisma.research_projects.update({
      where: {
        id,
        tenant_id: tenantId,
        student_program_enrollments: {
          programs: { organization_id: currentOrganizationId },
        },
      },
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
    const tenantId = await resolveResearchProjectTenant(this.prisma, userId);
    const scope = await resolveResearchProjectScope(
      this.prisma,
      tenantId,
      userId,
      RESEARCH_PROJECT_WRITE_ROLES,
    );
    const result = await this.prisma.research_projects.deleteMany({
      where: {
        id,
        tenant_id: tenantId,
        ...researchProjectScopeWhere(scope),
      },
    });
    if (result.count === 0) {
      throw new NotFoundException('Research project not found');
    }
    return { success: true };
  }
}
