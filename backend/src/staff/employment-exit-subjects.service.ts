import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type {
  EmploymentExitSubjectPageDto,
  EmploymentExitSubjectQueryDto,
} from './dto/employment-exit-subjects.dto';

/** AC-J082-1: the picker fields only, of the granted schools. */
@Injectable()
export class EmploymentExitSubjectsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    tenantId: string,
    organizationIds: string[],
    query: EmploymentExitSubjectQueryDto,
  ): Promise<EmploymentExitSubjectPageDto> {
    const where = {
      tenant_id: tenantId,
      organization_id: { in: organizationIds },
      deleted_at: null,
    };
    if (query.cursor) {
      const known = await this.prisma.staff.findFirst({
        where: { ...where, id: query.cursor },
        select: { id: true },
      });
      if (!known) throw new BadRequestException('Unknown cursor');
    }
    const limit = query.limit ?? 25;
    const rows = await this.prisma.staff.findMany({
      where,
      select: {
        id: true,
        staff_number: true,
        profiles: { select: { full_name: true } },
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
      ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
    });
    const page = rows.slice(0, limit);
    return {
      pagination: 'LIVE_KEYSET',
      items: page.map((row) => ({
        id: row.id,
        staff_number: row.staff_number,
        full_name: row.profiles?.full_name ?? 'Unnamed',
      })),
      next_cursor: rows.length > limit ? page[page.length - 1].id : null,
    };
  }
}
