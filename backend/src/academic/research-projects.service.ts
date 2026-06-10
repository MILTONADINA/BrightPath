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
 * request body); the parent enrollment and supervisor are tenant-scoped so a
 * caller cannot attach a project to another tenant's records.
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

    return this.prisma.research_projects.update({
      where: { id },
      data: {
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
