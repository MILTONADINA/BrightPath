import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  deriveCaseSchools,
  type CaseSchoolClient,
} from './comm-moderation-school.helper';

/**
 * features/feature-09 FR-011, FR-024.b. One keyset batch of the reports the
 * actor is no party to (reporter, author, or ever a participant of the
 * conversation), each with its derived school.
 */
export type CaseScanClient = CaseSchoolClient &
  Pick<PrismaService, '$queryRaw' | 'conversation_participants'>;

export interface ScannedCase {
  id: string;
  purpose: string;
  reason_code: string;
  evidence_digest: string;
  created_at: Date;
  school: string | null;
}

type Row = Omit<ScannedCase, 'school'> & {
  conversation_id: string;
  reporter_id: string;
  sender_id: string;
  sent_at: Date | null;
};

export async function scanModerationCases(
  prisma: CaseScanClient,
  tenantId: string,
  actorId: string,
  afterId: string | null,
  size: number,
): Promise<{ cases: ScannedCase[]; lastId: string | null; more: boolean }> {
  const after = afterId
    ? Prisma.sql`AND (r.created_at, r.id) < (
        SELECT b.created_at, b.id FROM comm_message_reports b
          JOIN conversation_messages bm
            ON bm.id = b.message_id AND bm.tenant_id = b.tenant_id
         WHERE b.id = ${afterId}::uuid AND b.tenant_id = ${tenantId}::uuid
           AND b.reporter_id <> ${actorId}::uuid
           AND bm.sender_id <> ${actorId}::uuid
           AND NOT EXISTS (
             SELECT 1 FROM conversation_participants bp
              WHERE bp.tenant_id = b.tenant_id
                AND bp.conversation_id = b.conversation_id
                AND bp.user_id = ${actorId}::uuid))`
    : Prisma.empty;
  const rows = await prisma.$queryRaw<Row[]>`
    SELECT r.id, r.purpose, r.reason_code, r.evidence_digest, r.created_at,
           r.conversation_id, r.reporter_id, m.sender_id, m.created_at AS sent_at
    FROM comm_message_reports r
    JOIN conversation_messages m
      ON m.id = r.message_id
     AND m.tenant_id = r.tenant_id
    WHERE r.tenant_id = ${tenantId}::uuid
      AND r.reporter_id <> ${actorId}::uuid
      AND m.sender_id <> ${actorId}::uuid
      AND NOT EXISTS (
        SELECT 1 FROM conversation_participants p
         WHERE p.tenant_id = r.tenant_id
           AND p.conversation_id = r.conversation_id
           AND p.user_id = ${actorId}::uuid)
      ${after}
    ORDER BY r.created_at DESC, r.id DESC
    LIMIT ${size}
  `;
  const mine = rows.length
    ? await prisma.conversation_participants.findMany({
        where: {
          tenant_id: tenantId,
          user_id: actorId,
          conversation_id: { in: rows.map((row) => row.conversation_id) },
        },
        select: { conversation_id: true },
        take: rows.length,
      })
    : [];
  const joined = new Set(mine.map((row) => row.conversation_id));
  const open = rows.filter(
    (row) =>
      !joined.has(row.conversation_id) &&
      row.sender_id !== actorId &&
      row.reporter_id !== actorId,
  );
  const schools = await deriveCaseSchools(
    prisma,
    tenantId,
    open.map((row) => ({
      reportId: row.id,
      conversationId: row.conversation_id,
      authorId: row.sender_id,
      sentAt: row.sent_at,
    })),
  );
  return {
    cases: open.map((row) => ({
      id: row.id,
      purpose: row.purpose,
      reason_code: row.reason_code,
      evidence_digest: row.evidence_digest,
      created_at: row.created_at,
      school: schools.get(row.id) ?? null,
    })),
    lastId: rows.length ? rows[rows.length - 1].id : null,
    more: rows.length === size,
  };
}

/** Cases with no school; null when there are too many reports to count here. */
export async function countCasesWithoutSchool(
  prisma: CaseScanClient,
  tenantId: string,
  actorId: string,
): Promise<number | null> {
  let after: string | null = null;
  let count = 0;
  for (let batch = 0; batch < 50; batch += 1) {
    const page: Awaited<ReturnType<typeof scanModerationCases>> =
      await scanModerationCases(prisma, tenantId, actorId, after, 100);
    count += page.cases.filter((c) => c.school === null).length;
    if (!page.more) return count;
    after = page.lastId;
  }
  return null;
}
