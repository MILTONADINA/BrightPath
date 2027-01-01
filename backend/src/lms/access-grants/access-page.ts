import { Prisma } from '@prisma/client';
import { families, refuse, type AccessActor } from './access-governance';
import type {
  AccessPageQuery,
  AccessPageDto,
  AccessItemDto,
} from './lms-access.dto';
import { decisions, newest, newestPublished, scoped } from './access-store';

function source(a: AccessActor, q: AccessPageQuery) {
  const tenant = a.tenantId;
  const org = a.schoolId;
  switch (q.view) {
    case 'students':
      return Prisma.sql`SELECT s.id, concat_ws(' ',s.first_name,s.last_name,s.admission_number) AS label
      FROM public.students s WHERE s.tenant_id=${tenant}::uuid AND s.organization_id=${org}::uuid AND s.deleted_at IS NULL`;
    case 'guardians': {
      if (a.family !== 'lms.guardian_access' || !q.studentId)
        refuse('GUARDIAN_SCOPE_DENIED');
      return Prisma.sql`SELECT DISTINCT ON (g.user_id) g.user_id AS id, concat_ws(' ',g.first_name,g.last_name) AS label
        FROM public.student_guardians sg JOIN public.guardians g ON g.tenant_id=sg.tenant_id AND g.id=sg.guardian_id
        JOIN public.students s ON s.tenant_id=sg.tenant_id AND s.id=sg.student_id AND s.deleted_at IS NULL
        JOIN public.learner_relationships rel ON rel.tenant_id=s.tenant_id AND rel.organization_id=s.organization_id
          AND rel.learner_id=s.id AND rel.purpose='guardian' AND NOT rel.legacy AND rel.state IN ('active','narrowed')
          AND rel.custody_restriction_ref IS NULL AND btrim(rel.proof_ref)<>'' AND rel.effective_from<=statement_timestamp()
          AND (rel.effective_to IS NULL OR rel.effective_to>statement_timestamp())
          AND ((rel.party_type='guardian' AND rel.party_id=g.id) OR (rel.party_type='principal' AND rel.party_id=g.user_id))
        WHERE s.tenant_id=${tenant}::uuid AND s.organization_id=${org}::uuid AND s.id=${q.studentId}::uuid
          AND g.user_id IS NOT NULL AND g.user_id<>${a.userId}::uuid
          AND NOT EXISTS (SELECT 1 FROM public.learner_relationships h
            JOIN public.guardians party ON party.tenant_id=h.tenant_id AND party.user_id=g.user_id
            WHERE h.tenant_id=s.tenant_id AND h.organization_id=s.organization_id AND h.learner_id=s.id
              AND h.purpose='guardian' AND ((h.party_type='guardian' AND h.party_id=party.id)
                OR (h.party_type='principal' AND h.party_id=g.user_id))
              AND (h.state='disputed' OR (h.state IN ('active','narrowed') AND h.custody_restriction_ref IS NOT NULL)))
          ORDER BY g.user_id,g.id`;
    }
    case 'materials': {
      if (a.family !== 'lms.guardian_access') refuse('GUARDIAN_SCOPE_DENIED');
      return Prisma.sql`SELECT m.id,m.title AS label,m.publication_version_no AS version,p.release_profile_version AS profile
        FROM public.course_materials m JOIN public.lms_capability_profile p ON p.tenant_id=m.tenant_id AND p.organization_id=m.organization_id
        WHERE m.tenant_id=${tenant}::uuid AND m.organization_id=${org}::uuid AND m.publication_state='published'
          AND p.capability='materials' AND p.enabled AND p.guardian_reads_enabled`;
    }
    case 'policies':
      return Prisma.sql`SELECT id,policy_text AS label,version_no AS version FROM (
      SELECT * FROM public.lms_access_policy_versions WHERE tenant_id=${tenant}::uuid AND organization_id=${org}::uuid
        AND family=${families[a.family]} ORDER BY version_no DESC LIMIT 1) p
        WHERE state='approved' AND effective_from<=statement_timestamp() AND effective_until>statement_timestamp()`;
    default:
      return Prisma.sql`SELECT d.id,concat_ws(' · ',concat_ws(' ',s.first_name,s.last_name),concat_ws(' ',g.first_name,g.last_name),m.title,d.content) AS label,
      d.version_no AS version,d.target_kind AS target,d.state,d.content,d.reason,d.evidence_ref AS evidence,d.provenance_ref AS provenance,
      d.effective_from AS "from",d.effective_until AS "until",d.student_id AS "studentId",d.guardian_user_id AS "guardianUserId",
      d.material_id AS "materialId",d.policy_id AS "policyId",d.projection,d.publication_version AS "publicationVersion",
      d.release_profile_version AS "releaseProfileVersion",pub.id IS NOT NULL AS published,
      (CASE WHEN pub.id IS NULL THEN ${newest} ELSE ${newestPublished} END) AS current, (${newest} AND pub.id IS NULL AND d.drafter_id<>${a.userId}::uuid
        AND d.effective_until>statement_timestamp()) AS reviewable
      FROM public.lms_access_drafts d LEFT JOIN (${decisions}) pub ON pub.tenant_id=d.tenant_id AND pub.organization_id=d.organization_id AND pub.draft_id=d.id
      LEFT JOIN public.students s ON s.tenant_id=d.tenant_id AND s.organization_id=d.organization_id AND s.id=d.student_id
      LEFT JOIN public.course_materials m ON m.tenant_id=d.tenant_id AND m.organization_id=d.organization_id AND m.id=d.material_id
      LEFT JOIN LATERAL (SELECT first_name,last_name FROM public.guardians x JOIN public.student_guardians sg ON sg.tenant_id=x.tenant_id AND sg.guardian_id=x.id
        WHERE x.tenant_id=d.tenant_id AND x.user_id=d.guardian_user_id AND sg.student_id=s.id ORDER BY x.id LIMIT 1) g ON true
      WHERE ${scoped(a)}`;
  }
}
export async function accessPage(
  tx: Prisma.TransactionClient,
  a: AccessActor,
  q: AccessPageQuery,
): Promise<AccessPageDto> {
  const limit = q.limit ?? 50;
  const rows = await tx.$queryRaw<
    AccessItemDto[]
  >(Prisma.sql`SELECT * FROM (${source(a, q)}) items
    WHERE (${q.after ?? null}::uuid IS NULL OR id>${q.after ?? null}::uuid) ORDER BY id LIMIT ${limit + 1}`);
  const data = rows.slice(0, limit).map(
    (row) =>
      Object.fromEntries(
        Object.entries(row)
          .filter(([, v]) => v !== null)
          .map(([k, v]) => [k, v instanceof Date ? v.toISOString() : v]),
      ) as AccessItemDto,
  );
  return {
    pagination: 'LIVE_KEYSET',
    data,
    nextCursor: rows.length > limit ? rows[limit - 1].id : null,
  };
}
