import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  COMM_CAPABILITY_GRANTS,
  type CommCapabilityGrantSource,
} from '../outbox/comm-capability-grants';
import { afterCursor, commPage } from './comm-keyset.helper';
import {
  requireCommAuthor,
  requireCommSchool,
  type CommLifecycleActor,
} from './comm-lifecycle.helper';
import {
  CommAudienceConversationPageDto,
  CommAudienceConversationQueryDto,
} from './dto/comm-audience-conversation.dto';

/**
 * features/feature-09 (J010): the conversations a draft may name. Admission is
 * the drafter's own grant at that school; a draft accepts only a conversation
 * the drafter is in, so only those are listed: id, title and member count.
 */
@Injectable()
export class CommAudienceConversationsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COMM_CAPABILITY_GRANTS)
    private readonly grants: CommCapabilityGrantSource,
  ) {}

  async list(
    actor: CommLifecycleActor,
    query: CommAudienceConversationQueryDto,
  ): Promise<CommAudienceConversationPageDto> {
    const { organization_id: schoolId } = query;
    await requireCommSchool(this.prisma, actor.tenantId, schoolId);
    await requireCommAuthor(this.grants, actor, schoolId);
    const limit = query.limit ?? 25;
    const where: Prisma.conversationsWhereInput = {
      tenant_id: actor.tenantId,
      conversation_participants: {
        some: {
          tenant_id: actor.tenantId,
          user_id: actor.actorId,
          left_at: null,
        },
      },
    };
    const [rows, total] = await Promise.all([
      this.prisma.conversations.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        select: {
          id: true,
          title: true,
          _count: {
            select: { conversation_participants: { where: { left_at: null } } },
          },
        },
        ...afterCursor(query.cursor),
        take: limit + 1,
      }),
      this.prisma.conversations.count({ where }),
    ]);
    const page = commPage(rows, total, limit, (row) => row.id);
    return {
      ...page,
      items: page.items.map((row) => ({
        id: row.id,
        title: row.title,
        member_count: row._count.conversation_participants,
      })),
    };
  }
}
