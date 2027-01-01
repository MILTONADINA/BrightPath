import { Prisma } from '@prisma/client';

export interface ReviewScope {
  tenant: string;
  school: string;
  actor: string;
}

export interface CaseRow {
  origin: string;
  participated: boolean;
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
  same_contact: SameContact[];
  suspended_pickups: { pickup_id: string; name: string }[];
  companions: { case_id: string; version: number; guardian: string }[];
  group_id: string | null;
}

export interface SameContact {
  party_id: string;
  guardian: string;
}

export interface PairRow {
  same_contact: SameContact[];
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
  JOIN public.students s ON s.tenant_id=x.tenant_id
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
    WHERE n.tenant_id=x.tenant_id AND n.organization_id=x.current_school AND n.learner_id=x.learner_id),
  (SELECT max(n.authorized_at) FROM public.boarding_recipient_authorizations n
    WHERE n.tenant_id=x.tenant_id AND n.organization_id=x.current_school AND n.student_id=x.learner_id),
  (SELECT max(n.created_at) FROM public.transport_handover_authorities n
    WHERE n.tenant_id=x.tenant_id AND n.organization_id=x.current_school AND n.student_id=x.learner_id)), false)`;

/** Contacts compare without case, spaces or country code. */
const email = (column: Prisma.Sql) =>
  Prisma.sql`lower(btrim(coalesce(${column},'')))`;
const phone = (column: Prisma.Sql) =>
  Prisma.sql`right(regexp_replace(coalesce(${column},''),'[^0-9]','','g'),9)`;

/** Other records of the learner's carers with this person's phone or e-mail. */
const SAME_CONTACT = Prisma.sql`(
  WITH account AS (
    SELECT a.user_id AS id FROM public.guardians a
      WHERE a.tenant_id=x.tenant_id AND a.id=x.party_id AND a.user_id IS NOT NULL
    UNION SELECT x.party_id WHERE x.party_type='principal'),
  mine AS (
    SELECT ${email(Prisma.sql`v.email`)} AS email, ${phone(Prisma.sql`v.phone`)} AS phone FROM (
      SELECT a.email, a.phone_primary AS phone FROM public.guardians a
        WHERE a.tenant_id=x.tenant_id AND a.id=x.party_id
      UNION ALL SELECT NULL, a.phone_secondary FROM public.guardians a
        WHERE a.tenant_id=x.tenant_id AND a.id=x.party_id
      UNION ALL SELECT u.email, u.phone FROM public.users u WHERE u.tenant_id=x.tenant_id AND u.id IN (SELECT id FROM account)
      UNION ALL SELECT f.email, f.phone FROM public.profiles f WHERE f.tenant_id=x.tenant_id AND f.id IN (SELECT id FROM account)
    ) v)
  SELECT coalesce(json_agg(json_build_object('party_id', o.id,
    'guardian', btrim(concat_ws(' ',o.first_name,o.last_name))) ORDER BY o.id), '[]'::json)
  FROM public.guardians o
  WHERE o.tenant_id=x.tenant_id AND o.id<>x.party_id
    AND (o.user_id IS NULL OR o.user_id NOT IN (SELECT id FROM account))
    AND (EXISTS (SELECT 1 FROM public.student_guardians n WHERE n.tenant_id=x.tenant_id
          AND n.student_id=x.learner_id AND n.guardian_id=o.id)
      OR EXISTS (SELECT 1 FROM public.learner_relationships n WHERE n.tenant_id=x.tenant_id
          AND n.organization_id=s.organization_id
          AND n.learner_id=x.learner_id AND n.party_type='guardian' AND n.party_id=o.id
          AND n.state IN ('active','narrowed')))
    AND EXISTS (SELECT 1 FROM mine m WHERE
      (m.email<>'' AND m.email=${email(Prisma.sql`o.email`)})
      OR (m.phone<>'' AND m.phone IN (${phone(Prisma.sql`o.phone_primary`)}, ${phone(Prisma.sql`o.phone_secondary`)})))
)`;

/** Pickups without an account that wait for a reviewer on this case. */
const SUSPENDED_PICKUPS = Prisma.sql`(
  SELECT coalesce(json_agg(json_build_object('pickup_id', s.id, 'name', s.name)
    ORDER BY s.name, s.id), '[]'::json)
  FROM (
    SELECT b.id, b.recipient_name::text AS name FROM public.guardian_link_held_rows h
      JOIN public.boarding_recipient_authorizations b ON b.tenant_id=h.tenant_id AND b.id=h.row_id
      WHERE h.tenant_id=x.tenant_id AND h.case_id=x.id AND h.source='boarding'
        AND b.student_id=x.learner_id AND b.organization_id=x.current_school
        AND b.recipient_user_id IS NULL AND b.status='held'
        AND (x.state='held' OR EXISTS (SELECT 1 FROM public.guardian_link_case_events e
          WHERE e.tenant_id=x.tenant_id AND e.case_id=x.id AND e.action='confirm_end'
            AND b.authorized_at>e.recorded_at))
    UNION SELECT a.id, a.recipient_ref::text FROM public.guardian_link_held_rows h
      JOIN public.transport_handover_authorities a ON a.tenant_id=h.tenant_id AND a.id=h.row_id
      WHERE h.tenant_id=x.tenant_id AND h.case_id=x.id AND h.source='handover'
        AND x.state='held'
        AND a.student_id=x.learner_id AND a.organization_id=x.current_school
        AND (a.valid_to IS NULL OR a.valid_to > now())
        AND a.recipient_ref !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        AND NOT EXISTS (SELECT 1 FROM public.guardian_link_held_rows w
          WHERE w.tenant_id=h.tenant_id AND w.row_id=h.row_id
            AND w.source IN ('handover_withdrawn','handover_released'))
  ) s)`;

/** The records held in the same act, each with the version on screen. */
const COMPANIONS = Prisma.sql`(
  SELECT coalesce(json_agg(json_build_object('case_id', o.id, 'version', o.version,
    'guardian', btrim(concat_ws(' ',og.first_name,og.last_name))) ORDER BY o.id), '[]'::json)
  FROM public.guardian_link_cases o
  LEFT JOIN public.guardians og ON og.tenant_id=o.tenant_id AND og.id=o.party_id
  WHERE o.tenant_id=x.tenant_id AND o.group_id=x.group_id AND o.id<>x.id AND o.state='held')`;

/** A party of the link never sees its case: the filter is in the query. */
export function caseRows(
  tx: Prisma.TransactionClient,
  { tenant, school, actor }: ReviewScope,
  filter: { id?: string; after?: string; limit?: number },
) {
  return tx.$queryRaw<CaseRow[]>(Prisma.sql`
    SELECT * FROM (
      SELECT x.id, x.organization_id AS origin, x.group_id, ${NEW_PERSON} AS new_person_added,
        EXISTS (SELECT 1 FROM public.guardian_link_case_events prev
          JOIN public.guardian_link_cases prior ON prior.tenant_id=prev.tenant_id AND prior.id=prev.case_id
          WHERE prior.tenant_id=x.tenant_id AND prior.learner_id=x.learner_id
            AND prev.actor_id=${actor}::uuid AND prev.action IN ('hold','propose_end')
            AND (prior.party_id=x.party_id OR prior.user_id=x.user_id OR prior.group_id=x.group_id
              OR prior.person_aliases && x.person_aliases)) AS participated,
        ${SAME_CONTACT} AS same_contact, ${SUSPENDED_PICKUPS} AS suspended_pickups,
        ${COMPANIONS} AS companions, x.version, x.state, x.learner_id, x.party_type, x.party_id, x.user_id,
        x.held_by, x.held_at, x.proposed_by, e.reason, e.evidence,
        coalesce(x.state='held' AND x.held_at < clock_timestamp() - interval '7 days', false) AS overdue,
        ${identified(actor)}
      FROM (SELECT c.*, ${school}::uuid AS current_school FROM public.guardian_link_cases c) x
      ${PARTY_JOINS}
      LEFT JOIN LATERAL (SELECT reason, evidence FROM public.guardian_link_case_events ev
        WHERE ev.tenant_id=x.tenant_id AND ev.case_id=x.id AND ev.reason IS NOT NULL
        ORDER BY ev.version DESC LIMIT 1) e ON true
      WHERE x.tenant_id=${tenant}::uuid AND s.organization_id=${school}::uuid
        AND (x.state IN ('proposed','held') OR (x.state='ended' AND (${NEW_PERSON}
          OR json_array_length(${SUSPENDED_PICKUPS}) > 0)))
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
      UNION
      -- A legacy account link alone; a bound guardian record stands for it.
      SELECT l.tenant_id, st.organization_id, l.student_id,
        CASE WHEN b.id IS NULL THEN 'principal' ELSE 'guardian' END, coalesce(b.id, l.parent_id)
      FROM public.parent_student_links l
      JOIN public.students st ON st.tenant_id=l.tenant_id AND st.id=l.student_id
      LEFT JOIN public.guardians b ON b.tenant_id=l.tenant_id AND b.user_id=l.parent_id
      WHERE l.tenant_id=${tenant}::uuid AND st.organization_id=${school}::uuid
    )
    SELECT * FROM (
      SELECT concat(x.learner_id,':',x.party_id) AS key, x.learner_id, x.party_type, x.party_id,
        ${SAME_CONTACT} AS same_contact,
        ${identified(actor)}
      FROM x
      ${PARTY_JOINS}
      WHERE s.organization_id=${school}::uuid AND NOT EXISTS (SELECT 1 FROM public.guardian_link_cases c
        WHERE c.tenant_id=x.tenant_id AND c.learner_id=x.learner_id
          AND c.party_type=x.party_type AND c.party_id=x.party_id
          AND c.state IN ('proposed','held','ended'))
    ) q WHERE NOT q.is_party
      ${search ? Prisma.sql`AND (q.learner ILIKE ${like} OR q.guardian ILIKE ${like})` : Prisma.empty}
      ${after ? Prisma.sql`AND q.key > ${after}` : Prisma.empty}
      ${pair ? Prisma.sql`AND q.learner_id=${pair.learner}::uuid AND q.party_type=${pair.partyType} AND q.party_id=${pair.party}::uuid` : Prisma.empty}
    ORDER BY q.key LIMIT ${pageSize(filter.limit) + 1}`);
}
