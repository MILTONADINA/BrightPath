import { Injectable } from '@nestjs/common';
import type { SchoolGrantActor } from '../../common/school-grant-actor.helper';
import { PrismaService } from '../../prisma/prisma.service';
import type { OperationDecisionListQueryDto } from './dto/operation-decision.dto';
import {
  decisionView,
  page,
  schoolNames,
  scoped,
} from './operation-decision-rows.helper';

/** The decision reads of feature 75, keyset paged within the granted schools. */
@Injectable()
export class OperationDecisionReadService {
  constructor(private readonly prisma: PrismaService) {}

  async list(actor: SchoolGrantActor, query: OperationDecisionListQueryDto) {
    const limit = Math.min(query.limit ?? 25, 100);
    const rows = await this.prisma.provider_operation_decisions.findMany({
      where: {
        family: 'MONEY',
        ...scoped(actor),
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    return page(rows.map(decisionView), limit);
  }

  async drafts(actor: SchoolGrantActor, query: OperationDecisionListQueryDto) {
    const limit = Math.min(query.limit ?? 25, 100);
    const rows = await this.prisma.provider_operation_decision_drafts.findMany({
      where: {
        ...scoped(actor),
        ...(query.cursor ? { id: { gt: query.cursor } } : {}),
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const found = page(rows, limit);
    const people = await this.prisma.profiles.findMany({
      where: {
        tenant_id: actor.tenantId,
        id: { in: found.items.map((row) => row.drafted_by) },
      },
      select: { id: true, full_name: true },
      take: 100,
    });
    const names = new Map(people.map((p) => [p.id, p.full_name]));
    return {
      ...found,
      items: found.items.map((row) => ({
        ...decisionView(row),
        drafter_name: names.get(row.drafted_by) ?? null,
        drafted_by_me: row.drafted_by === actor.userId,
      })),
    };
  }

  schools(actor: SchoolGrantActor) {
    return schoolNames(this.prisma, actor);
  }
}
