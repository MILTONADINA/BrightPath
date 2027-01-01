import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { QueueActor } from './actor';
import type { TranscriptQueuePageDto } from './dto';

@Injectable()
export class TranscriptRequestQueueService {
  constructor(private readonly prisma: PrismaService) {}

  /** The school's requests, oldest id first, at most 100 a page. */
  queue(actor: QueueActor, limit = 50, cursor?: string) {
    return this.page(actor, {}, limit, cursor);
  }

  /** The requests this person filed, at this school. */
  mine(actor: QueueActor, limit = 50, cursor?: string) {
    return this.page(actor, { requested_by: actor.actorId }, limit, cursor);
  }

  private async page(
    actor: QueueActor,
    extra: { requested_by?: string },
    limit: number,
    cursor?: string,
  ): Promise<TranscriptQueuePageDto> {
    const rows = await this.prisma.transcript_requests.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: actor.organizationId,
        ...extra,
        ...(cursor ? { id: { gt: cursor } } : {}),
      },
      select: {
        id: true,
        student_id: true,
        request_type: true,
        purpose: true,
        status: true,
        created_at: true,
      },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    const students = await this.prisma.students.findMany({
      where: {
        tenant_id: actor.tenantId,
        id: { in: page.map((row) => row.student_id) },
      },
      select: { id: true, first_name: true, last_name: true },
      take: limit,
    });
    const names = new Map(
      students.map((s) => [s.id, `${s.first_name} ${s.last_name}`]),
    );
    return {
      pagination: 'LIVE_KEYSET',
      items: page.map(({ student_id, status, created_at, ...row }) => ({
        ...row,
        student_name: names.get(student_id) ?? 'Unknown learner',
        status: status ?? 'unknown',
        created_at: created_at?.toISOString() ?? null,
      })),
      next_cursor: rows.length > limit ? page[page.length - 1].id : null,
    };
  }
}
