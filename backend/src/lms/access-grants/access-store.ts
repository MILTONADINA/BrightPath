import { Prisma } from '@prisma/client';
import { families, type AccessActor } from './access-governance';

export interface AccessProposal {
  intentId: string;
  target: 'policy' | 'guardian' | 'accommodation';
  state: 'approved' | 'revoked';
  studentId?: string;
  guardianUserId?: string;
  materialId?: string;
  policyId?: string;
  publicationVersion?: number;
  releaseProfileVersion?: string;
  projection?: 'summary' | 'content';
  content: string;
  evidence: string;
  provenance: string;
  reason: string;
  from: string;
  until: string;
}
export interface AccessDraft {
  id: string;
  drafter_id: string;
  target_kind: AccessProposal['target'];
  student_id: string | null;
  material_id: string | null;
  guardian_user_id: string | null;
  publication_version: number | null;
  release_profile_version: string | null;
  projection: string | null;
  policy_id: string | null;
  state: AccessProposal['state'];
  version_no: number;
  content: string;
}
export const scoped = (a: AccessActor) => Prisma.sql`
  d.tenant_id=${a.tenantId}::uuid AND d.organization_id=${a.schoolId}::uuid AND d.family=${families[a.family]}`;
const laterVersion = Prisma.sql`
  WHERE newer.tenant_id=d.tenant_id AND newer.organization_id=d.organization_id
    AND newer.family=d.family AND newer.target_kind=d.target_kind
    AND newer.student_id IS NOT DISTINCT FROM d.student_id
    AND newer.material_id IS NOT DISTINCT FROM d.material_id
    AND newer.guardian_user_id IS NOT DISTINCT FROM d.guardian_user_id
    AND newer.version_no>d.version_no`;
export const newest = Prisma.sql`NOT EXISTS (SELECT 1 FROM public.lms_access_drafts newer ${laterVersion})`;
export const decisions = Prisma.sql`
  SELECT tenant_id,organization_id,draft_id,actor_id,intent_id,id FROM public.lms_access_policy_versions
  UNION ALL SELECT tenant_id,organization_id,draft_id,actor_id,intent_id,id FROM public.lms_guardian_grant_decisions
  UNION ALL SELECT tenant_id,organization_id,draft_id,actor_id,intent_id,id FROM public.lms_accommodation_decisions
`;
export const newestPublished = Prisma.sql`NOT EXISTS (
  SELECT 1 FROM public.lms_access_drafts newer JOIN (${decisions}) issued
    ON issued.tenant_id=newer.tenant_id AND issued.organization_id=newer.organization_id AND issued.draft_id=newer.id
  ${laterVersion})`;
export function draftInput(a: AccessActor, p: AccessProposal) {
  return Prisma.sql`SELECT ${a.tenantId}::uuid AS tenant_id, ${a.schoolId}::uuid AS organization_id,
    'lms.access.draft' AS operation_id, ${p.intentId}::text AS intent_id, ${a.userId}::uuid AS drafter_id,
    ${families[a.family]}::text AS family, ${p.target}::text AS target_kind, ${p.state}::text AS state,
    ${p.studentId ?? null}::uuid AS student_id, ${p.materialId ?? null}::uuid AS material_id,
    ${p.guardianUserId ?? null}::uuid AS guardian_user_id, ${p.policyId ?? null}::uuid AS policy_id,
    ${p.publicationVersion ?? null}::int AS publication_version, ${p.releaseProfileVersion ?? null}::text AS release_profile_version,
    ${p.projection ?? null}::text AS projection, ${p.content.trim()}::text AS content, ${p.reason.trim()}::text AS reason,
    ${p.evidence.trim()}::text AS evidence_ref, ${p.provenance.trim()}::text AS provenance_ref,
    ${new Date(p.from)}::timestamptz AS effective_from, ${new Date(p.until)}::timestamptz AS effective_until`;
}
export const draftFields = Prisma.sql`tenant_id,organization_id,operation_id,intent_id,drafter_id,family,target_kind,state,
  student_id,material_id,guardian_user_id,policy_id,publication_version,release_profile_version,projection,
  content,reason,evidence_ref,provenance_ref,effective_from,effective_until`;

export function publication(
  a: AccessActor,
  draft: AccessDraft,
  intentId: string,
  record: string | null,
) {
  const common = Prisma.sql`tenant_id,organization_id,operation_id,intent_id,version_no,actor_id,requested_by,
    reason,evidence_ref,provenance_ref,effective_from,effective_until,draft_id,state`;
  const values = Prisma.sql`SELECT d.tenant_id,d.organization_id,'lms.access.publish',${intentId},d.version_no,
    ${a.userId}::uuid,d.drafter_id,d.reason,d.evidence_ref,d.provenance_ref,d.effective_from,d.effective_until,d.id,d.state`;
  const source = Prisma.sql`FROM public.lms_access_drafts d WHERE ${scoped(a)} AND d.id=${draft.id}::uuid RETURNING id`;
  switch (draft.target_kind) {
    case 'policy':
      return Prisma.sql`INSERT INTO public.lms_access_policy_versions (${common},family,policy_text)
      ${values},d.family,d.content ${source}`;
    case 'guardian':
      return Prisma.sql`INSERT INTO public.lms_guardian_grant_decisions
      (${common},material_id,student_id,guardian_user_id,purpose,projection,publication_version,release_profile_version,policy_id,record_ref)
      ${values},d.material_id,d.student_id,d.guardian_user_id,'learning_content',d.projection,d.publication_version,
      d.release_profile_version,d.policy_id,${record}::uuid ${source}`;
    case 'accommodation':
      return Prisma.sql`INSERT INTO public.lms_accommodation_decisions (${common},owner_ref,policy_id,record_ref)
      ${values},d.student_id,d.policy_id,${record}::uuid ${source}`;
  }
}
