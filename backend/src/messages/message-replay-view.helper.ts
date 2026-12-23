import type { ReplayView } from '../common/interceptors/idempotency.interceptor';
import { requireTenantId } from '../common/require-tenant-id';
import type { PrismaService } from '../prisma/prisma.service';
import type { MessageResponseDto } from './dto/message-response.dto';
import type { DurableProcessMessageVersionDto } from './message-versions/dto/message-versions.dto';
import { projectMessagesForViewer } from './message-visibility.helper';
import { withheldWhileRestricted } from './message-restricted-view.helper';
import { MODERATED_CONTENT_TYPE } from './messages-conversations.service';

/**
 * features/feature-09 "FR-006 every reader of a restricted message": what a
 * same-key retry of a message route is answered with. The stored idempotent
 * response is projected on the way out; the stored row is not touched, and a
 * failed lookup propagates so the stored body is never returned unchecked.
 */

/**
 * The cached body is the ResponseInterceptor envelope (that interceptor runs
 * inside the idempotency one); the message is its `data`.
 */
function replayOf<T>(
  view: (prisma: PrismaService, tenantId: string, dto: T) => Promise<T>,
): ReplayView {
  return async (prisma, tenantId, cached) => {
    const tenant = requireTenantId(tenantId);
    const body = cached as { success?: unknown; data?: unknown };
    if ('success' in body && 'data' in body) {
      return { ...body, data: await view(prisma, tenant, body.data as T) };
    }
    return view(prisma, tenant, cached as T);
  };
}

/** Send and legacy edit routes: a MessageResponseDto. */
export const messageReplayView = replayOf<MessageResponseDto>(
  async (prisma, tenantId, message) => {
    const [view] = await projectMessagesForViewer(
      prisma,
      tenantId,
      [message],
      (row, moderated) =>
        Promise.resolve(
          moderated
            ? {
                ...row,
                content: '',
                contentType: MODERATED_CONTENT_TYPE,
                attachmentUrl: null,
              }
            : row,
        ),
    );
    return view;
  },
);

/** Versioned edit route: a DurableProcessMessageVersionDto. */
export const messageVersionReplayView =
  replayOf<DurableProcessMessageVersionDto>(
    async (prisma, tenantId, version) => {
      const [view] = await withheldWhileRestricted(
        prisma,
        tenantId,
        version.message_id,
        'content',
        [version],
      );
      return view;
    },
  );
