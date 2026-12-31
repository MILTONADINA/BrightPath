import { Prisma } from '@prisma/client';

export interface ReviewScope {
  tenant: string;
  school: string;
  actor: string;
}

export interface CaseRow {
  id: string;
  version: number;
  state: string;
  learner_id: string;
  party_type: string;
  party_id: string;
  user_id: string | null;
  held_by: string | null;
  held_at: Date | null;
  proposed_by: string | null;
  learner: string | null;
  guardian: string | null;
  is_party: boolean;
  overdue: boolean;
  reason: string | null;
  evidence: string | null;
  new_person_added: boolean;
}

export interface PairRow {
  key: string;
  learner_id: string;
  party_type: string;
  party_id: string;
  learner: string | null;
  guardian: string | null;
  is_party: boolean;
}

export const PAGE_SIZE = 25;

/** The caller's page, never more than 100. */
export const pageSize = (limit?: number) =>
  Math.min(Math.max(limit ?? PAGE_SIZE, 1), 100);

/** Names and the self-party test for one (learner, party) pair aliased `x`. */
function identified(actor: string) {
  return Prisma.sql`
    nullif(btrim(concat_ws(' ',s.first_name,s.last_name)),'') AS learner,
    nullif(btrim(CASE x.party_type WHEN 'guardian' THEN concat_ws(' ',g.first_name,g.last_name)
      ELSE p.full_name END),'') AS guardian,
    (coalesce(s.profile_id=${actor}::uuid,false) OR coalesce(g.user_id=${actor}::uuid,false)
      OR coalesce(x.party_type='principal' AND x.party_id=${actor}::uuid,false)) AS is_party`;
}

const PARTY_JOINS = Prisma.sql`
  LEFT JOIN public.students s ON s.tenant_id=x.tenant_id AND s.organization_id=x.organization_id
    AND s.id=x.learner_id
  LEFT JOIN public.guardians g ON x.party_type='guardian' AND g.tenant_id=x.tenant_id AND g.id=x.party_id
  LEFT JOIN public.profiles p ON x.party_type='principal' AND p.tenant_id=x.tenant_id AND p.id=x.party_id`;

/**
 * A link, relationship or pickup authority added for the learner after the hold.
 * The system cannot always tell that it is the same person, so the case says so.
 */
const NEW_PERSON = Prisma.sql`coalesce(x.held_at < greatest(
  (SELECT max(n.created_at) FROM public.student_guardians n
    WHERE n.tenant_id=x.tenant_id AND n.student_id=x.learner_id),
  (SELECT max(n.created_at) FROM public.learner_relationships n
    WHERE n.tenant_id=x.tenant_id AND n.learner_id=x.learner_id),
  (SELECT max(n.created_at) FROM public.transport_handover_authorities n
    WHERE n.tenant_id=x.tenant_id AND n.student_id=x.learner_id)), false)`;

/** A party of the link never sees its case: the filter is in the query. */
export function caseRows(
  tx: Prisma.TransactionClient,
  { tenant, school, actor }: ReviewScope,
  filter: { id?: string; after?: string; limit?: number },
) {
  return tx.$queryRaw<CaseRow[]>(Prisma.sql`
    SELECT * FROM (
      SELECT x.id, ${NEW_PERSON} AS new_person_added, x.version, x.state, x.learner_id, x.party_type, x.party_id, x.user_id,
        x.held_by, x.held_at, x.proposed_by, e.reason, e.evidence,
        coalesce(x.state='held' AND x.held_at < clock_timestamp() - interval '7 days', false) AS overdue,
        ${identified(actor)}
      FROM public.guardian_link_cases x
      ${PARTY_JOINS}
      LEFT JOIN LATERAL (SELECT reason, evidence FROM public.guardian_link_case_events ev
        WHERE ev.tenant_id=x.tenant_id AND ev.case_id=x.id AND ev.reason IS NOT NULL
        ORDER BY ev.version DESC LIMIT 1) e ON true
      WHERE x.tenant_id=${tenant}::uuid AND x.organization_id=${school}::uuid
        AND (x.state IN ('proposed','held') OR (x.state='ended' AND ${NEW_PERSON}))
        AND x.user_id IS DISTINCT FROM ${actor}::uuid
    ) c WHERE NOT c.is_party
      ${filter.id ? Prisma.sql`AND c.id=${filter.id}::uuid` : Prisma.empty}
      ${filter.after ? Prisma.sql`AND c.id > ${filter.after}::uuid` : Prisma.empty}
    ORDER BY c.id LIMIT ${pageSize(filter.limit) + 1}`);
}

/** Pairs that give access now and have no case: what a reviewer picks from. */
export function pairRows(
  tx: Prisma.TransactionClient,
  { tenant, school, actor }: ReviewScope,
  filter: {
    after?: string;
    search?: string;
    limit?: number;
    pair?: { learner: string; partyType: string; party: string };
  },
) {
  const { pair, search, after } = filter;
  const like = `%${(search ?? '').replace(/[\\%_]/g, '\\$&')}%`;
  return tx.$queryRaw<PairRow[]>(Prisma.sql`
    WITH x AS (
      SELECT sg.tenant_id, st.organization_id, sg.student_id AS learner_id,
        'guardian'::text AS party_type, sg.guardian_id AS party_id
      FROM public.student_guardians sg
      JOIN public.students st ON st.tenant_id=sg.tenant_id AND st.id=sg.student_id
      WHERE sg.tenant_id=${tenant}::uuid AND st.organization_id=${school}::uuid
      UNION
      SELECT r.tenant_id, r.organization_id, r.learner_id, r.party_type, r.party_id
      FROM public.learner_relationships r
      WHERE r.tenant_id=${tenant}::uuid AND r.organization_id=${school}::uuid
        AND r.purpose='guardian' AND r.state IN ('active','narrowed','disputed')
    )
    SELECT * FROM (
      SELECT concat(x.learner_id,':',x.party_id) AS key, x.learner_id, x.party_type, x.party_id,
        ${identified(actor)}
      FROM x
      ${PARTY_JOINS}
      WHERE NOT EXISTS (SELECT 1 FROM public.guardian_link_cases c
        WHERE c.tenant_id=x.tenant_id AND c.learner_id=x.learner_id
          AND c.party_type=x.party_type AND c.party_id=x.party_id
          AND c.state IN ('proposed','held','ended'))
    ) q WHERE NOT q.is_party
      ${search ? Prisma.sql`AND (q.learner ILIKE ${like} OR q.guardian ILIKE ${like})` : Prisma.empty}
      ${after ? Prisma.sql`AND q.key > ${after}` : Prisma.empty}
      ${pair ? Prisma.sql`AND q.learner_id=${pair.learner}::uuid AND q.party_type=${pair.partyType} AND q.party_id=${pair.party}::uuid` : Prisma.empty}
    ORDER BY q.key LIMIT ${pageSize(filter.limit) + 1}`);
}
