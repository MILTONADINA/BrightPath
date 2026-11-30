import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOptionGroupDto } from './dto/subject-option-group.dto';
import type { AcademicListPage } from './dto/academic-list-page.dto';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  emptyCursorPage,
  toCursorPage,
} from '../common/keyset-pagination.helper';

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

  async list(userId: string, page: AcademicListPage = {}) {
    const tenantId = await this.tenant(userId);
    const limit = Math.min(page.limit ?? 100, 100);
    if (!tenantId) return emptyCursorPage(limit);
    // academic-14: keyset page with completeness signal; a 500-row silent cap
    // hid option groups beyond the first page.
    const where = { tenant_id: tenantId };
    const cursor = decodeCreatedAtCursor(page.after);
    const [rows, total] = await Promise.all([
      this.prisma.subject_option_groups.findMany({
        where,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        take: limit + 1,
        ...createdAtCursorArgs(cursor),
      }),
      this.prisma.subject_option_groups.count({ where }),
    ]);
    return toCursorPage(rows, limit, total);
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
