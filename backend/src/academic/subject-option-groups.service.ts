import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOptionGroupDto } from './dto/subject-option-group.dto';
import { IdKeysetQueryDto } from '../common/dto/id-keyset-query.dto';
import {
  emptyAcademicPage,
  findAcademicIdPage,
} from './academic-id-page.helper';

/**
 * Subject option-groups (portal SubjectOptionGroup) — named baskets of subjects
 * with min/max selection rules per level. Tenant is resolved from the caller's
 * profile (never the client), and every query is tenant-scoped; a tenant-less
 * caller reads an honest empty list.
 */
@Injectable()
export class SubjectOptionGroupsService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  async list(userId: string, query?: IdKeysetQueryDto) {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return emptyAcademicPage(query);
    return findAcademicIdPage({
      where: { tenant_id: tenantId },
      query,
      find: (args) => this.prisma.subject_option_groups.findMany(args),
      count: (where) => this.prisma.subject_option_groups.count({ where }),
    });
  }

  async create(userId: string, dto: CreateOptionGroupDto) {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('No tenant for user');
    // Cross-field rule the per-field DTO validators can't express: a basket that
    // requires MORE selections than it permits is logically unsatisfiable
    // (a student could never pick min from a max-capped set).
    if (dto.min_selections > dto.max_selections) {
      throw new BadRequestException(
        'min_selections cannot exceed max_selections',
      );
    }
    return this.prisma.subject_option_groups.create({
      data: {
        tenant_id: tenantId,
        name: dto.name,
        description: dto.description ?? null,
        min_selections: dto.min_selections,
        max_selections: dto.max_selections,
        applicable_levels: dto.applicable_levels,
      },
    });
  }
}
