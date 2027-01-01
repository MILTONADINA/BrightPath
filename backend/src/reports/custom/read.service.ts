import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { QueueActor } from '../../grades/request-queue/actor';
import { readableFields } from './access';
import type { CustomReportFieldPageDto, CustomReportPageDto } from './dto';

export const DEFINITION_SELECT = {
  id: true,
  name: true,
  dataset: true,
  fields: true,
  status_filter: true,
} as const;

/** The reader's field choices and the reports they authored at this school. */
@Injectable()
export class CustomReportReadService {
  constructor(private readonly prisma: PrismaService) {}

  async fields(actor: QueueActor): Promise<CustomReportFieldPageDto> {
    const readable = await readableFields(this.prisma, actor);
    return {
      pagination: 'BOUNDED',
      items: readable.map(({ key, dataset, label }) => ({
        key,
        dataset,
        label,
      })),
    };
  }

  async list(
    actor: QueueActor,
    limit = 50,
    cursor?: string,
  ): Promise<CustomReportPageDto> {
    const rows = await this.prisma.custom_report_definitions.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
        author_id: actor.actorId,
        ...(cursor ? { id: { gt: cursor } } : {}),
      },
      select: DEFINITION_SELECT,
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const items = rows.slice(0, limit);
    return {
      pagination: 'LIVE_KEYSET',
      items,
      next_cursor: rows.length > limit ? items[items.length - 1].id : null,
    };
  }
}
