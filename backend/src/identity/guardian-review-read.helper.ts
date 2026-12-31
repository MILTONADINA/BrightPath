import { Prisma } from '@prisma/client';
import type { GuardianReviewItemDto } from './dto/guardian-review.dto';

export interface ReviewScope {
  tenant: string;
  school: string;
  actor: string;
}
interface ReviewRow extends Omit<GuardianReviewItemDto, 'can_confirm'> {
  proposer: string | null;
  guardian_id: string;
  learner_profile: string | null;
}

// One bounded join; a missing party binding is not a negative self-match.
export function reviewRows(
  tx: Prisma.TransactionClient,
  scope: ReviewScope,
  filter: { id?: string; after?: string },
) {
  const { tenant, school } = scope;
  return tx.$queryRaw<ReviewRow[]>(Prisma.sql`
    SELECT r.id, r.version, r.state, p.id AS guardian_id, p.full_name AS guardian,
      s.profile_id AS learner_profile, concat_ws(' ',s.first_name,s.last_name) AS learner,
      q.intent_id AS proposal_id, q.proposer, q.reason, q.evidence
    FROM public.learner_relationships r
    JOIN public.students s ON s.tenant_id=r.tenant_id AND s.organization_id=r.organization_id
      AND s.id=r.learner_id AND s.deleted_at IS NULL AND s.current_status='active'
    LEFT JOIN public.guardians g ON r.party_type='guardian' AND g.tenant_id=r.tenant_id AND g.id=r.party_id
    JOIN public.profiles p ON p.tenant_id=r.tenant_id AND p.id=CASE r.party_type
      WHEN 'principal' THEN r.party_id WHEN 'guardian' THEN g.user_id END
    LEFT JOIN public.guardian_review_proposals q ON q.tenant_id=r.tenant_id AND q.organization_id=r.organization_id
      AND q.relationship_id=r.id AND q.expected_version=r.version
    WHERE r.tenant_id=${tenant}::uuid AND r.organization_id=${school}::uuid
      AND r.purpose='guardian' AND NOT r.legacy AND r.state IN ('active','narrowed','disputed')
      AND r.effective_from < clock_timestamp() AND (r.effective_to IS NULL OR r.effective_to > clock_timestamp())
      AND nullif(trim(p.full_name),'') IS NOT NULL
      ${filter.id ? Prisma.sql`AND r.id=${filter.id}::uuid` : Prisma.empty}
      ${filter.after ? Prisma.sql`AND r.id > ${filter.after}::uuid` : Prisma.empty}
    ORDER BY r.id LIMIT 26 ${filter.id ? Prisma.sql`FOR UPDATE OF r, s, p` : Prisma.empty}
  `);
}

export function reviewPage(rows: ReviewRow[], actor: string) {
  const items = rows
    .slice(0, 25)
    .map(
      ({
        id,
        version,
        state,
        learner,
        guardian,
        proposal_id,
        reason,
        evidence,
        proposer,
      }) => ({
        id,
        version,
        state,
        learner,
        guardian,
        can_confirm: Boolean(proposal_id && proposer !== actor),
        ...(proposal_id ? { proposal_id, reason, evidence } : {}),
      }),
    );
  return { items, ...(rows.length > 25 ? { next: rows[24].id } : {}) };
}
