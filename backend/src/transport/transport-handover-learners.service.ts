import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ListHandoverLearnersQueryDto } from './dto/transport-handover-learners.dto';
import { TransportContext } from './transport-core.helper';

const SELECT = {
  id: true,
  first_name: true,
  middle_name: true,
  last_name: true,
  admission_number: true,
} satisfies Prisma.studentsSelect;

/**
 * Feature 38 FR-015.a: the learners a handover-authority holder may choose
 * from. Name and admission number only; the schools come from the grant door.
 */
@Injectable()
export class TransportHandoverLearnersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    ctx: TransportContext,
    schools: string[],
    query: ListHandoverLearnersQueryDto,
  ) {
    const limit = query.limit ?? 50;
    const scope: Prisma.studentsWhereInput = {
      tenant_id: ctx.tenantId,
      organization_id: { in: schools },
      deleted_at: null,
    };
    const and: Prisma.studentsWhereInput[] = [];
    // Each word must appear somewhere, so "first last" finds the learner.
    for (const word of (query.q ?? '').split(/\s+/).filter(Boolean)) {
      const contains = { contains: word, mode: 'insensitive' as const };
      and.push({
        OR: [
          { first_name: contains },
          { middle_name: contains },
          { last_name: contains },
          { admission_number: contains },
        ],
      });
    }
    if (query.cursor) {
      const at = await this.prisma.students.findFirst({
        where: { ...scope, id: query.cursor },
        select: SELECT,
      });
      if (!at) return this.page([], null);
      and.push({
        OR: [
          { last_name: { gt: at.last_name } },
          { last_name: at.last_name, first_name: { gt: at.first_name } },
          {
            last_name: at.last_name,
            first_name: at.first_name,
            id: { gt: at.id },
          },
        ],
      });
    }
    const rows = await this.prisma.students.findMany({
      where: { ...scope, AND: and },
      select: SELECT,
      orderBy: [{ last_name: 'asc' }, { first_name: 'asc' }, { id: 'asc' }],
      take: limit + 1,
    });
    const data = rows.slice(0, limit).map((row) => ({
      id: row.id,
      full_name: [row.first_name, row.middle_name, row.last_name]
        .filter(Boolean)
        .join(' '),
      admission_number: row.admission_number,
    }));
    return this.page(
      data,
      rows.length > limit ? data[data.length - 1].id : null,
    );
  }

  private page<T>(data: T[], next_cursor: string | null) {
    return { pagination: 'LIVE_KEYSET' as const, data, next_cursor };
  }
}
