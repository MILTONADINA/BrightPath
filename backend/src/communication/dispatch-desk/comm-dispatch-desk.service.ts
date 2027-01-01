import { Injectable } from '@nestjs/common';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { sanitizeRichContent } from '../../common/rich-content-allowlist.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { afterCursor, commPage } from '../audiences/comm-keyset.helper';
import { resolveDispatchAudience } from '../outbox/comm-dispatch-audience.helper';
import { resolveDispatchContext } from '../outbox/comm-dispatch-context.helper';
import { reviewedDispatchDigest } from '../outbox/comm-dispatch-digest.helper';
import { commLifecycleActor } from '../audiences/comm-lifecycle.helper';
import { audienceNotAvailable } from './comm-dispatch-desk-access.helper';
import { sentDispatches, unsentAudiences } from './comm-dispatch-desk.helper';
import type {
  CommDeskMessageQueryDto,
  CommDeskPreviewQueryDto,
  CommDeskSchoolQueryDto,
} from './comm-dispatch-desk.dto';

const EXCERPT = 160;

/**
 * features/feature-09 FR-023: what the send screen picks from and shows. Reads
 * only, each decided by CommDispatchDeskGuard first; the send itself is
 * POST /communication/dispatches.
 */
@Injectable()
export class CommDispatchDeskService {
  constructor(private readonly prisma: PrismaService) {}

  async audiences(req: AuthenticatedRequest, query: CommDeskSchoolQueryDto) {
    const actor = commLifecycleActor(req);
    return unsentAudiences(this.prisma, actor, query);
  }

  /** The drafter's messages of one published audience that were not sent yet. */
  async messages(req: AuthenticatedRequest, query: CommDeskMessageQueryDto) {
    const actor = commLifecycleActor(req);
    const scope = {
      tenant_id: actor.tenantId,
      organization_id: query.organization_id,
    };
    const audience = await this.prisma.comm_dispatch_audiences.findFirst({
      where: { ...scope, id: query.audience_ref },
    });
    if (
      !audience?.published_by ||
      audience.sender_principal_id === actor.actorId
    )
      throw audienceNotAvailable();
    const limit = query.limit ?? 25;
    const where = {
      tenant_id: actor.tenantId,
      conversation_id: audience.conversation_id,
      sender_id: audience.sender_principal_id,
      is_deleted: false,
    };
    const [rows, total] = await Promise.all([
      this.prisma.conversation_messages.findMany({
        where,
        select: { id: true, content: true, created_at: true },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        ...afterCursor(query.cursor),
        take: limit + 1,
      }),
      this.prisma.conversation_messages.count({ where }),
    ]);
    const sent = await this.prisma.comm_messages.findMany({
      where: { ...scope, id: { in: rows.map((row) => row.id) } },
      select: { id: true },
      take: limit + 1,
    });
    const gone = new Set(sent.map((row) => row.id));
    const page = commPage(rows, total, limit, (row) => row.id);
    return {
      ...page,
      items: page.items
        .filter((row) => !gone.has(row.id))
        .map((row) => ({
          id: row.id,
          excerpt: sanitizeRichContent(row.content, 'sms').slice(0, EXCERPT),
          written_at: row.created_at,
        })),
    };
  }

  /** Who would not receive it and why, and the digest the send carries back. */
  async preview(req: AuthenticatedRequest, query: CommDeskPreviewQueryDto) {
    const actor = commLifecycleActor(req);
    const { audience, body } = await resolveDispatchContext(
      this.prisma,
      actor.tenantId,
      actor.actorId,
      query,
    );
    if (audience.organization_id !== query.organization_id)
      throw audienceNotAvailable();
    const found = await resolveDispatchAudience(
      this.prisma,
      actor.tenantId,
      query.organization_id,
      audience,
      new Date(),
    );
    return {
      body,
      reviewed_digest: reviewedDispatchDigest(
        query.message_ref,
        query.audience_ref,
        body,
      ),
      members: found.estimated,
      will_receive: found.recipients.length,
      will_not_receive: found.excluded,
      reasons: found.reasons,
    };
  }

  async sent(req: AuthenticatedRequest, query: CommDeskSchoolQueryDto) {
    const actor = commLifecycleActor(req);
    return sentDispatches(this.prisma, actor, query);
  }
}
