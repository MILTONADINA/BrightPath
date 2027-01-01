import type { PrismaService } from '../../prisma/prisma.service';
import { afterCursor, commPage } from '../audiences/comm-keyset.helper';
import type { CommLifecycleActor } from '../audiences/comm-lifecycle.helper';
import {
  OUTBOX_ACCEPTED,
  OUTBOX_FAILED,
  OUTBOX_INDETERMINATE,
  OUTBOX_SUPPRESSED,
} from '../outbox/comm-outbox-rules.helper';
import type { CommDeskSchoolQueryDto } from './comm-dispatch-desk.dto';

/** More replaced versions than this in one school are not listed around. */
const REPLACED_BOUND = 1000;

/** Published versions in force that the reader did not draft. */
export async function unsentAudiences(
  prisma: PrismaService,
  actor: CommLifecycleActor,
  query: CommDeskSchoolQueryDto,
) {
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: query.organization_id,
  };
  const replaced = await prisma.comm_dispatch_audiences.findMany({
    where: { ...scope, supersedes_audience_id: { not: null } },
    select: { supersedes_audience_id: true },
    orderBy: { id: 'desc' },
    take: REPLACED_BOUND,
  });
  const where = {
    ...scope,
    published_by: { not: null },
    sender_principal_id: { not: actor.actorId },
    id: {
      notIn: replaced.flatMap((row) => row.supersedes_audience_id ?? []),
    },
  };
  const limit = query.limit ?? 25;
  const [rows, total] = await Promise.all([
    prisma.comm_dispatch_audiences.findMany({
      where,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      ...afterCursor(query.cursor),
      take: limit + 1,
    }),
    prisma.comm_dispatch_audiences.count({ where }),
  ]);
  const page = commPage(rows, total, limit, (row) => row.id);
  const titles = await prisma.conversations.findMany({
    where: {
      tenant_id: actor.tenantId,
      id: { in: page.items.map((row) => row.conversation_id) },
    },
    select: { id: true, title: true },
    take: limit,
  });
  const items = await Promise.all(
    page.items.map(async (row) => ({
      id: row.id,
      purpose: row.purpose,
      locale: row.locale,
      version: row.version ?? 1,
      conversation_title:
        titles.find((found) => found.id === row.conversation_id)?.title ?? null,
      member_count: await prisma.comm_dispatch_audience_members.count({
        where: { ...scope, audience_id: row.id },
      }),
      published_at: row.created_at,
    })),
  );
  return { ...page, items };
}

const OUTCOMES: Record<string, 'accepted' | 'failed' | 'suppressed'> = {
  [OUTBOX_ACCEPTED]: 'accepted',
  [OUTBOX_FAILED]: 'failed',
  [OUTBOX_SUPPRESSED]: 'suppressed',
};

/** The school's sends, newest first, as counts by state: no words, no person. */
export async function sentDispatches(
  prisma: PrismaService,
  actor: CommLifecycleActor,
  query: CommDeskSchoolQueryDto,
) {
  const scope = {
    tenant_id: actor.tenantId,
    organization_id: query.organization_id,
  };
  const where = { ...scope, audience_ref: { not: null } };
  const limit = query.limit ?? 25;
  const [rows, total] = await Promise.all([
    prisma.comm_messages.findMany({
      where,
      select: { id: true, intent_id: true, purpose: true, created_at: true },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      ...afterCursor(query.cursor),
      take: limit + 1,
    }),
    prisma.comm_messages.count({ where }),
  ]);
  const page = commPage(rows, total, limit, (row) => row.id);
  const groups = await prisma.comm_outbox.groupBy({
    by: ['message_id', 'state'],
    where: { ...scope, message_id: { in: page.items.map((row) => row.id) } },
    _count: { _all: true },
  });
  return {
    ...page,
    items: page.items.map((row) => {
      const recipients = {
        pending: 0,
        accepted: 0,
        failed: 0,
        suppressed: 0,
        indeterminate: 0,
      };
      for (const group of groups.filter((g) => g.message_id === row.id)) {
        const key =
          group.state === OUTBOX_INDETERMINATE
            ? 'indeterminate'
            : (OUTCOMES[group.state] ?? 'pending');
        recipients[key] += group._count._all;
      }
      return {
        dispatch_ref: row.intent_id,
        purpose: row.purpose,
        sent_at: row.created_at,
        recipients,
      };
    }),
  };
}
