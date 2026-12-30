import { type Prisma } from '@prisma/client';
import {
  type ApprovalRecord,
  type DraftRecord,
  type DutyRuleRepository,
  type PublicationRecord,
} from './duty-rules.types';

const first = <T>(rows: T[]): T | null => rows[0] ?? null;

/**
 * One school's rule facts. Backend queries bypass RLS, so every statement
 * carries both the tenant and the school (feature 82 FR-009, FR-017).
 */
export function createSchoolDutyRuleRepository(
  db: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
): DutyRuleRepository {
  return {
    async scopeExists() {
      const rows = await db.$queryRaw<unknown[]>`
        SELECT 1 FROM public.schools
         WHERE tenant_id = ${tenantId}::uuid
           AND organization_id = ${organizationId}::uuid`;
      return rows.length > 0;
    },
    async findDraft(id) {
      return first(
        await db.$queryRaw<DraftRecord[]>`
          SELECT * FROM public.access_duty_school_rule_drafts
           WHERE tenant_id = ${tenantId}::uuid
             AND organization_id = ${organizationId}::uuid
             AND id = ${id}::uuid`,
      );
    },
    async findDraftByIntent(intentId) {
      return first(
        await db.$queryRaw<DraftRecord[]>`
          SELECT * FROM public.access_duty_school_rule_drafts
           WHERE tenant_id = ${tenantId}::uuid
             AND organization_id = ${organizationId}::uuid
             AND intent_id = ${intentId}::uuid`,
      );
    },
    async findApproval(draftId) {
      return first(
        await db.$queryRaw<ApprovalRecord[]>`
          SELECT * FROM public.access_duty_school_rule_approvals
           WHERE tenant_id = ${tenantId}::uuid
             AND organization_id = ${organizationId}::uuid
             AND draft_id = ${draftId}::uuid`,
      );
    },
    async findApprovalByIntent(intentId) {
      return first(
        await db.$queryRaw<ApprovalRecord[]>`
          SELECT * FROM public.access_duty_school_rule_approvals
           WHERE tenant_id = ${tenantId}::uuid
             AND organization_id = ${organizationId}::uuid
             AND intent_id = ${intentId}::uuid`,
      );
    },
    async findPublication(draftId) {
      return first(
        await db.$queryRaw<PublicationRecord[]>`
          SELECT * FROM public.access_duty_school_rule_publications
           WHERE tenant_id = ${tenantId}::uuid
             AND organization_id = ${organizationId}::uuid
             AND draft_id = ${draftId}::uuid`,
      );
    },
    async findPublicationByIntent(intentId) {
      return first(
        await db.$queryRaw<PublicationRecord[]>`
          SELECT * FROM public.access_duty_school_rule_publications
           WHERE tenant_id = ${tenantId}::uuid
             AND organization_id = ${organizationId}::uuid
             AND intent_id = ${intentId}::uuid`,
      );
    },
    async latestVersionNo() {
      const rows = await db.$queryRaw<{ version_no: number }[]>`
        SELECT COALESCE(MAX(version_no), 0)::int AS version_no
          FROM public.access_duty_school_rule_publications
         WHERE tenant_id = ${tenantId}::uuid
           AND organization_id = ${organizationId}::uuid`;
      return rows[0].version_no;
    },
    async insertDraft(d) {
      return first(
        await db.$queryRaw<DraftRecord[]>`
          INSERT INTO public.access_duty_school_rule_drafts
            (tenant_id, organization_id, base_version, pairs, reason,
             drafted_by, intent_id, request_digest)
          VALUES (${tenantId}::uuid, ${organizationId}::uuid,
            ${d.base_version}::int, ${JSON.stringify(d.pairs)}::jsonb,
            ${d.reason}, ${d.drafted_by}::uuid, ${d.intent_id}::uuid,
            ${d.request_digest})
          ON CONFLICT DO NOTHING
          RETURNING *`,
      );
    },
    async insertApproval(a) {
      return first(
        await db.$queryRaw<ApprovalRecord[]>`
          INSERT INTO public.access_duty_school_rule_approvals
            (tenant_id, organization_id, draft_id, drafted_by, approved_by,
             intent_id, request_digest)
          VALUES (${tenantId}::uuid, ${organizationId}::uuid,
            ${a.draft_id}::uuid, ${a.drafted_by}::uuid,
            ${a.approved_by}::uuid, ${a.intent_id}::uuid, ${a.request_digest})
          ON CONFLICT DO NOTHING
          RETURNING *`,
      );
    },
    async insertPublication(p) {
      return first(
        await db.$queryRaw<PublicationRecord[]>`
          INSERT INTO public.access_duty_school_rule_publications
            (tenant_id, organization_id, draft_id, drafted_by, version_no,
             published_by, effective_from, intent_id, request_digest)
          VALUES (${tenantId}::uuid, ${organizationId}::uuid,
            ${p.draft_id}::uuid, ${p.drafted_by}::uuid,
            ${p.version_no}::int, ${p.published_by}::uuid,
            GREATEST(COALESCE(${p.effective_from}::timestamptz, now()), now()),
            ${p.intent_id}::uuid, ${p.request_digest})
          ON CONFLICT DO NOTHING
          RETURNING *`,
      );
    },
    listDrafts({ take, cursor }) {
      return db.$queryRaw<DraftRecord[]>`
        SELECT * FROM public.access_duty_school_rule_drafts
         WHERE tenant_id = ${tenantId}::uuid
           AND organization_id = ${organizationId}::uuid
           AND (${cursor ?? null}::uuid IS NULL OR id > ${cursor ?? null}::uuid)
         ORDER BY id
         LIMIT ${take}::int`;
    },
  };
}
