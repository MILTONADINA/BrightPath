import { Prisma } from '@prisma/client';
import {
  type ApprovalRecord,
  type DraftRecord,
  type DutyRuleRepository,
  type PublicationRecord,
} from './duty-rules.types';

const first = <T>(rows: T[]): T | null => rows[0] ?? null;

/**
 * The typed pair rows of draft `d`, in order. Fewer rows than the draft
 * declares give null, which the in-force read refuses as unreadable.
 */
const PAIRS = Prisma.raw(`(
    SELECT CASE WHEN COUNT(*) = d.pair_count THEN COALESCE(json_agg(
             json_build_object('operation_a', c.operation_a, 'operation_b', c.operation_b)
             ORDER BY c.position), '[]'::json) END
      FROM public.access_duty_platform_rule_draft_pairs c
     WHERE c.draft_id = d.id
  ) AS pairs`);

/**
 * Platform-wide rule facts: CONTROL_PLANE tables with no tenant by design
 * (feature 82 FR-015). Reached only after the platform-operator authority.
 */
export function createPlatformDutyRuleRepository(
  db: Prisma.TransactionClient,
): DutyRuleRepository {
  return {
    scopeExists: () => Promise.resolve(true),
    async findDraft(id) {
      return first(
        await db.$queryRaw<DraftRecord[]>`
          SELECT d.*, ${PAIRS} FROM public.access_duty_platform_rule_drafts d
           WHERE id = ${id}::uuid`,
      );
    },
    async findDraftByIntent(intentId) {
      return first(
        await db.$queryRaw<DraftRecord[]>`
          SELECT d.*, ${PAIRS} FROM public.access_duty_platform_rule_drafts d
           WHERE intent_id = ${intentId}::uuid`,
      );
    },
    async findApproval(draftId) {
      return first(
        await db.$queryRaw<ApprovalRecord[]>`
          SELECT * FROM public.access_duty_platform_rule_approvals
           WHERE draft_id = ${draftId}::uuid`,
      );
    },
    async findApprovalByIntent(intentId) {
      return first(
        await db.$queryRaw<ApprovalRecord[]>`
          SELECT * FROM public.access_duty_platform_rule_approvals
           WHERE intent_id = ${intentId}::uuid`,
      );
    },
    async findPublication(draftId) {
      return first(
        await db.$queryRaw<PublicationRecord[]>`
          SELECT * FROM public.access_duty_platform_rule_publications
           WHERE draft_id = ${draftId}::uuid`,
      );
    },
    async findPublicationByIntent(intentId) {
      return first(
        await db.$queryRaw<PublicationRecord[]>`
          SELECT * FROM public.access_duty_platform_rule_publications
           WHERE intent_id = ${intentId}::uuid`,
      );
    },
    async latestVersionNo() {
      const rows = await db.$queryRaw<{ version_no: number }[]>`
        SELECT COALESCE(MAX(version_no), 0)::int AS version_no
          FROM public.access_duty_platform_rule_publications`;
      return rows[0].version_no;
    },
    async insertDraft(d) {
      // One statement: the draft and its pair rows are written together.
      const pairs = JSON.stringify(d.pairs);
      return first(
        await db.$queryRaw<DraftRecord[]>`
          WITH draft AS (
            INSERT INTO public.access_duty_platform_rule_drafts
              (base_version, pair_count, reason, drafted_by, intent_id, request_digest)
            VALUES (${d.base_version}::int, ${d.pairs.length}::int,
              ${d.reason}, ${d.drafted_by}::uuid, ${d.intent_id}::uuid,
              ${d.request_digest})
            ON CONFLICT DO NOTHING
            RETURNING *
          ), written AS (
            INSERT INTO public.access_duty_platform_rule_draft_pairs
              (draft_id, pair_count, position, operation_a, operation_b)
            SELECT draft.id, draft.pair_count, e.position::int,
              e.pair->>'operation_a', e.pair->>'operation_b'
              FROM draft, jsonb_array_elements(${pairs}::jsonb)
                WITH ORDINALITY AS e(pair, position)
          )
          SELECT draft.*, ${pairs}::jsonb AS pairs FROM draft`,
      );
    },
    async insertApproval(a) {
      return first(
        await db.$queryRaw<ApprovalRecord[]>`
          INSERT INTO public.access_duty_platform_rule_approvals
            (draft_id, drafted_by, approved_by, intent_id, request_digest)
          VALUES (${a.draft_id}::uuid, ${a.drafted_by}::uuid,
            ${a.approved_by}::uuid, ${a.intent_id}::uuid, ${a.request_digest})
          ON CONFLICT DO NOTHING
          RETURNING *`,
      );
    },
    async insertPublication(p) {
      return first(
        await db.$queryRaw<PublicationRecord[]>`
          INSERT INTO public.access_duty_platform_rule_publications
            (draft_id, approved_by, version_no, published_by, effective_from,
             intent_id, request_digest)
          VALUES (${p.draft_id}::uuid, ${p.approved_by}::uuid,
            ${p.version_no}::int, ${p.published_by}::uuid,
            GREATEST(COALESCE(${p.effective_from}::timestamptz, now()), now()),
            ${p.intent_id}::uuid, ${p.request_digest})
          ON CONFLICT DO NOTHING
          RETURNING *`,
      );
    },
    listDrafts({ take, cursor }) {
      return db.$queryRaw<DraftRecord[]>`
        SELECT d.*, ${PAIRS} FROM public.access_duty_platform_rule_drafts d
         WHERE (${cursor ?? null}::uuid IS NULL OR (d.drafted_at, d.id) < (
           SELECT c.drafted_at, c.id FROM public.access_duty_platform_rule_drafts c
           WHERE c.id = ${cursor ?? null}::uuid))
         ORDER BY d.drafted_at DESC, d.id DESC
         LIMIT ${take}::int`;
    },
  };
}
