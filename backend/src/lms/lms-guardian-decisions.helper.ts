import type { Prisma } from '@prisma/client';

interface Grant {
  id: string;
  organization_id: string;
  projection: string;
}
interface Decision {
  publication_version: number;
  id: string;
  projection: string;
  state: string;
  verified: boolean;
  held: boolean;
  in_window: boolean;
}

/** FR-003. Select the head BEFORE filtering by state, publication or time.
 * Otherwise an expired or withdrawn replacement could revive its predecessor.
 * The bounded candidate set comes from the guardian's own grants. */
export async function latestDecisionsOnGrants<T extends Grant>(
  prisma: Prisma.TransactionClient,
  tenantId: string,
  guardianId: string,
  grants: T[],
): Promise<(T & { publication_version: number })[]> {
  if (!grants.length) return [];
  const rows = await prisma.$queryRaw<Decision[]>`
    SELECT g.id, d.publication_version, d.projection, d.state, r.verified, r.held,
      (d.effective_from <= statement_timestamp() AND
       statement_timestamp() < d.effective_until) AS in_window
    FROM public.lms_material_guardian_grants g
    JOIN public.students s ON s.tenant_id = g.tenant_id AND s.id = g.student_id
      AND s.organization_id = g.organization_id AND s.deleted_at IS NULL
    JOIN public.course_materials m ON m.tenant_id = g.tenant_id AND m.id = g.material_id
      AND m.organization_id = g.organization_id AND m.publication_state = 'published'
    JOIN public.lms_capability_profile p ON p.tenant_id = g.tenant_id
      AND p.organization_id = g.organization_id AND p.capability = 'materials'
      AND p.enabled AND p.guardian_reads_enabled
    JOIN LATERAL (
      SELECT a.* FROM public.lms_guardian_grant_decisions a
      WHERE a.tenant_id = g.tenant_id AND a.organization_id = g.organization_id
        AND a.student_id = g.student_id AND a.guardian_user_id = g.guardian_user_id
        AND a.material_id = g.material_id AND a.purpose = g.purpose
      ORDER BY a.version_no DESC LIMIT 1
    ) d ON d.record_ref = g.id AND d.publication_version = m.publication_version_no
      AND d.release_profile_version = p.release_profile_version
      AND d.release_profile_version = g.release_profile_version
    JOIN LATERAL (
      SELECT v.* FROM public.lms_access_policy_versions v
      WHERE v.tenant_id=g.tenant_id AND v.organization_id=g.organization_id
        AND v.family='lms_guardian_material' ORDER BY v.version_no DESC LIMIT 1
    ) policy ON policy.id=d.policy_id AND policy.state='approved'
      AND policy.effective_from<=statement_timestamp() AND policy.effective_until>statement_timestamp()
    JOIN LATERAL (
      SELECT bool_or(rel.state IN ('active','narrowed') AND NOT rel.legacy
        AND btrim(rel.proof_ref) <> '' AND rel.effective_from <= statement_timestamp()
        AND (rel.effective_to IS NULL OR statement_timestamp() < rel.effective_to)
        AND EXISTS (SELECT 1 FROM public.student_guardians link
          WHERE link.tenant_id = g.tenant_id AND link.student_id = g.student_id
            AND link.guardian_id = party.id)) AS verified,
        bool_or(rel.state = 'disputed' OR (rel.state IN ('active','narrowed')
          AND rel.custody_restriction_ref IS NOT NULL)) AS held
      FROM public.learner_relationships rel
      JOIN public.guardians party ON party.tenant_id = rel.tenant_id
        AND party.user_id = g.guardian_user_id
      WHERE rel.tenant_id = g.tenant_id AND rel.organization_id = g.organization_id
        AND rel.learner_id = g.student_id AND rel.purpose = 'guardian'
        AND ((rel.party_type = 'guardian' AND rel.party_id = party.id)
          OR (rel.party_type = 'principal' AND rel.party_id = g.guardian_user_id))
    ) r ON true
    WHERE g.tenant_id = ${tenantId}::uuid AND g.guardian_user_id = ${guardianId}::uuid
      AND g.organization_id = ANY(${grants.map((g) => g.organization_id)}::uuid[])
      AND g.id = ANY(${grants.map((g) => g.id)}::uuid[])
      AND g.revoked_at IS NULL AND g.purpose = 'learning_content'`;
  const byId = new Map(rows.map((row) => [row.id, row]));
  return grants.flatMap((grant) => {
    const head = byId.get(grant.id);
    if (
      !head?.verified ||
      head.held !== false ||
      !head.in_window ||
      head.state !== 'approved'
    )
      return [];
    const approved = {
      ...grant,
      publication_version: head.publication_version,
    };
    if (head.projection === 'summary')
      return [{ ...approved, projection: 'summary' }];
    return head.projection === 'content' ? [approved] : [];
  });
}
