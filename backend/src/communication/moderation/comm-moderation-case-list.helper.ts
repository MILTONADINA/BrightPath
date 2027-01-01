import type { PrismaService } from '../../prisma/prisma.service';
import {
  decodeCreatedAtCursor,
  encodeCreatedAtCursor,
} from '../../common/keyset-pagination.helper';
import type { CommCapabilityGrantSource } from '../outbox/comm-capability-grants';
import { heldModerationSchools } from './comm-moderation-authority.helper';
import {
  isModerationGrantApprover,
  type ModerationGrantDb,
} from './comm-moderation-grant-reads.helper';
import {
  countCasesWithoutSchool,
  scanModerationCases,
  type CaseScanClient,
  type ScannedCase,
} from './comm-moderation-case-scan.helper';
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
 * actor id. Tenant-predicated, and filtered to the schools where the caller holds
 * the grant (FR-024.b). Keyset page on (created_at desc, id desc).
 */
export const LIST_CAPABILITY = 'communication.moderation.triage' as const;

/** At most this many steps per case exist (one per kind); used to bound the read. */
const MAX_STEPS_PER_CASE = 10;

type CaseListClient = CaseScanClient &
  ModerationGrantDb &
  Pick<PrismaService, 'comm_moderation_steps'>;

/** A page is filled from at most this many batches; the cursor goes on. */
const MAX_BATCHES = 20;

export async function listModerationCases(
  prisma: CaseListClient,
  grants: CommCapabilityGrantSource,
  tenantId: string,
  actorId: string,
  query: CommModerationCaseListQueryDto,
): Promise<CommModerationCaseListResponseDto> {
  const held = new Set(
    await heldModerationSchools(
      grants,
      {
        tenantId,
        actorId,
        capability: LIST_CAPABILITY,
      },
      prisma,
    ),
  );
  const limit = Math.min(
    Math.max(query.limit ?? COMM_MODERATION_CASE_PAGE_DEFAULT, 1),
    COMM_MODERATION_CASE_PAGE_MAX,
  );
  const cursor = decodeCreatedAtCursor(query.after);
  const found: ScannedCase[] = [];
  let after = cursor?.id ?? null;
  let more = true;
  for (let batch = 0; more && batch < MAX_BATCHES; batch += 1) {
    const scan = await scanModerationCases(
      prisma,
      tenantId,
      actorId,
      after,
      limit + 1,
    );
    found.push(...scan.cases.filter((c) => c.school && held.has(c.school)));
    after = scan.lastId;
    more = scan.more;
    if (found.length > limit) break;
  }
  const page = found.slice(0, limit);
  const last = page[page.length - 1];
  // A full page resumes after its last case; an unfinished scan after its last row.
  const resume = found.length > limit ? last.id : more && after ? after : null;
  const withoutSchool =
    !query.after &&
    (await isModerationGrantApprover(grants, tenantId, actorId, prisma))
      ? {
          without_school_count: await countCasesWithoutSchool(
            prisma,
            tenantId,
            actorId,
          ),
        }
      : {};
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
  return {
    pagination: 'LIVE_KEYSET',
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
      hasMore: resume !== null,
      nextCursor:
        resume !== null
          ? encodeCreatedAtCursor({
              id: resume,
              created_at: last?.created_at ?? new Date(),
            })
          : null,
      ...withoutSchool,
    },
  };
}
