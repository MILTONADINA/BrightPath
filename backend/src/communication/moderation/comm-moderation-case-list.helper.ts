import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  decodeCreatedAtCursor,
  encodeCreatedAtCursor,
} from '../../common/keyset-pagination.helper';
import {
  requireCommCapability,
  type CommCapabilityGrantSource,
} from '../outbox/comm-capability-grants';
import { deriveModerationState } from './comm-moderation-rules.helper';
import {
  COMM_MODERATION_CASE_PAGE_DEFAULT,
  COMM_MODERATION_CASE_PAGE_MAX,
  type CommModerationCaseListQueryDto,
  type CommModerationCaseListResponseDto,
} from './comm-moderation-case-list.dto';

/**
 * features/feature-09 FR-011 (BP-COMMS-MODERATION-TRIAGE-001) and US-09.2. The triage
 * queue: the spec's API table puts `GET /moderation/cases` behind `moderation.triage`
 * plus the conflict check, so the list asks for communication.moderation.triage from the
 * deny-by-default grant source before any read. A case the actor is conflicted on (the
 * actor reported it or wrote the reported message) is excluded inside the query, before
 * the page cap, so the page never reveals that such a case exists. The projection is the
 * minimum: digest, purpose, reason, derived state and report time; no content and no
 * actor id. Tenant-predicated (conversations carry no school id, so cases are
 * tenant-scoped, as on the case view). Keyset page on (created_at desc, id desc).
 */
export const LIST_CAPABILITY = 'communication.moderation.triage' as const;

/** At most this many steps per case exist (one per kind); used to bound the read. */
const MAX_STEPS_PER_CASE = 10;

type CaseListClient = Pick<
  PrismaService,
  '$queryRaw' | 'comm_moderation_steps'
>;

interface CaseRow {
  id: string;
  purpose: string;
  reason_code: string;
  evidence_digest: string;
  created_at: Date;
}

export async function listModerationCases(
  prisma: CaseListClient,
  grants: CommCapabilityGrantSource,
  tenantId: string,
  actorId: string,
  query: CommModerationCaseListQueryDto,
): Promise<CommModerationCaseListResponseDto> {
  await requireCommCapability(grants, {
    tenantId,
    organizationId: null,
    actorId,
    capability: LIST_CAPABILITY,
  });
  const limit = Math.min(
    Math.max(query.limit ?? COMM_MODERATION_CASE_PAGE_DEFAULT, 1),
    COMM_MODERATION_CASE_PAGE_MAX,
  );
  const cursor = decodeCreatedAtCursor(query.after);
  const after = cursor
    ? Prisma.sql`AND (r.created_at, r.id) < (
        SELECT b.created_at, b.id FROM comm_message_reports b
          JOIN conversation_messages bm
            ON bm.id = b.message_id AND bm.tenant_id = b.tenant_id
         WHERE b.id = ${cursor.id}::uuid AND b.tenant_id = ${tenantId}::uuid
           AND b.reporter_id <> ${actorId}::uuid
           AND bm.sender_id <> ${actorId}::uuid)`
    : Prisma.empty;
  const rows = await prisma.$queryRaw<CaseRow[]>`
    SELECT r.id, r.purpose, r.reason_code, r.evidence_digest, r.created_at
    FROM comm_message_reports r
    JOIN conversation_messages m
      ON m.id = r.message_id
     AND m.tenant_id = r.tenant_id
    WHERE r.tenant_id = ${tenantId}::uuid
      AND r.reporter_id <> ${actorId}::uuid
      AND m.sender_id <> ${actorId}::uuid
      ${after}
    ORDER BY r.created_at DESC, r.id DESC
    LIMIT ${limit + 1}
  `;
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const steps = page.length
    ? await prisma.comm_moderation_steps.findMany({
        where: {
          tenant_id: tenantId,
          report_id: { in: page.map((row) => row.id) },
        },
        select: { report_id: true, seq: true, kind: true, outcome: true },
        take: page.length * MAX_STEPS_PER_CASE,
      })
    : [];
  const byCase = new Map<string, typeof steps>();
  for (const step of steps) {
    const list = byCase.get(step.report_id) ?? [];
    list.push(step);
    byCase.set(step.report_id, list);
  }
  const last = page[page.length - 1];
  return {
    data: page.map((row) => ({
      report_id: row.id,
      state: deriveModerationState(byCase.get(row.id) ?? []),
      purpose: row.purpose,
      reason_code: row.reason_code,
      evidence_digest: row.evidence_digest,
      reported_at: row.created_at,
    })),
    meta: {
      limit,
      hasMore,
      nextCursor:
        hasMore && last
          ? encodeCreatedAtCursor({ id: last.id, created_at: last.created_at })
          : null,
    },
  };
}
