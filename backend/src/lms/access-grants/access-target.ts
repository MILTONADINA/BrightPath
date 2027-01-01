import type { Prisma } from '@prisma/client';
import { ENROLLED_STATUSES } from '../../students/enrollment-status';
import { families, refuse, type AccessActor } from './access-governance';
import type { AccessDraft } from './access-store';

export async function checkTarget(
  tx: Prisma.TransactionClient,
  a: AccessActor,
  d: AccessDraft,
) {
  if (a.userId === d.guardian_user_id || d.drafter_id === d.guardian_user_id)
    refuse('SELF_APPROVAL_DENIED');
  if (d.target_kind === 'policy') {
    if (
      d.student_id ||
      d.material_id ||
      d.guardian_user_id ||
      d.policy_id ||
      d.projection ||
      d.publication_version ||
      d.release_profile_version
    )
      refuse('POLICY_INVALID');
    if (d.state === 'revoked') {
      const [head] = await tx.$queryRaw<
        { state: string; policy_text: string }[]
      >`
        SELECT state,policy_text FROM public.lms_access_policy_versions
        WHERE tenant_id=${a.tenantId}::uuid AND organization_id=${a.schoolId}::uuid AND family=${families[a.family]}
        ORDER BY version_no DESC LIMIT 1`;
      if (head?.state !== 'approved' || head.policy_text !== d.content)
        refuse('BASE_VERSION_STALE');
    }
    return;
  }
  const scope = { tenant_id: a.tenantId, organization_id: a.schoolId };
  if (
    !d.student_id ||
    !d.policy_id ||
    (a.family === 'lms.guardian_access'
      ? d.target_kind !== 'guardian'
      : d.target_kind !== 'accommodation')
  )
    refuse('INVALID_DECISION');
  const student = await tx.students.findFirst({
    where: { ...scope, id: d.student_id, deleted_at: null },
    select: { profile_id: true },
  });
  if (!student) refuse('SUBJECT_NOT_FOUND');
  if (student.profile_id === a.userId || student.profile_id === d.drafter_id)
    refuse('SELF_APPROVAL_DENIED');
  if (
    d.target_kind === 'accommodation' &&
    (d.material_id ||
      d.guardian_user_id ||
      d.projection ||
      d.publication_version ||
      d.release_profile_version)
  )
    refuse('INVALID_DECISION');
  if (d.state === 'revoked') {
    // A withdrawal must point to this school's existing head. It must still
    // work after loss of enrolment, profile access or policy expiry.
    const [head] =
      d.target_kind === 'guardian'
        ? await tx.$queryRaw<{ state: string; policy_id: string }[]>`
        SELECT state,policy_id FROM (SELECT * FROM public.lms_guardian_grant_decisions
          WHERE tenant_id=${a.tenantId}::uuid AND organization_id=${a.schoolId}::uuid
            AND student_id=${d.student_id}::uuid AND material_id=${d.material_id}::uuid
            AND guardian_user_id=${d.guardian_user_id}::uuid AND purpose='learning_content'
          ORDER BY version_no DESC LIMIT 1) g WHERE g.publication_version=${d.publication_version}
            AND g.release_profile_version=${d.release_profile_version} AND g.projection=${d.projection}`
        : await tx.$queryRaw<{ state: string; policy_id: string }[]>`
        SELECT state,policy_id FROM public.lms_accommodation_decisions
          WHERE tenant_id=${a.tenantId}::uuid AND organization_id=${a.schoolId}::uuid
            AND owner_ref=${d.student_id}::uuid ORDER BY version_no DESC LIMIT 1`;
    if (head?.state !== 'approved' || head.policy_id !== d.policy_id)
      refuse('BASE_VERSION_STALE');
    return;
  }
  const [policy] = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM (SELECT * FROM public.lms_access_policy_versions
      WHERE tenant_id=${a.tenantId}::uuid AND organization_id=${a.schoolId}::uuid AND family=${families[a.family]}
      ORDER BY version_no DESC LIMIT 1) p WHERE p.state='approved'
      AND p.effective_from<=statement_timestamp() AND statement_timestamp()<p.effective_until`;
  if (!policy || policy.id !== d.policy_id) refuse('POLICY_NOT_CONFIGURED');
  if (d.target_kind === 'accommodation') return;
  if (
    !d.material_id ||
    !d.guardian_user_id ||
    !d.projection ||
    !d.release_profile_version ||
    !d.publication_version
  )
    refuse('GUARDIAN_SCOPE_DENIED');
  const profile = await tx.lms_capability_profile.findFirst({
    where: {
      ...scope,
      capability: 'materials',
      enabled: true,
      guardian_reads_enabled: true,
      release_profile_version: d.release_profile_version,
    },
  });
  const material = await tx.course_materials.findFirst({
    where: {
      ...scope,
      id: d.material_id,
      publication_state: 'published',
      publication_version_no: d.publication_version,
    },
    select: { class_id: true, course_id: true },
  });
  if (!profile || !material) refuse('GUARDIAN_SCOPE_DENIED');
  const enrollment = {
    tenant_id: a.tenantId,
    student_id: d.student_id,
    status: { in: ENROLLED_STATUSES },
  };
  const enrolled = material.class_id
    ? await tx.student_enrollments.findFirst({
        where: {
          ...enrollment,
          deleted_at: null,
          class_sections: {
            tenant_id: a.tenantId,
            class_id: material.class_id,
          },
        },
      })
    : material.course_id &&
      (await tx.student_course_enrollments.findFirst({
        where: { ...enrollment, course_id: material.course_id },
      }));
  if (!enrolled) refuse('GUARDIAN_SCOPE_DENIED');
  const [link] = await tx.$queryRaw<{ verified: boolean; held: boolean }[]>`
    SELECT bool_or(r.state IN ('active','narrowed') AND NOT r.legacy AND btrim(r.proof_ref)<>''
      AND r.effective_from<=statement_timestamp() AND (r.effective_to IS NULL OR r.effective_to>statement_timestamp())
      AND EXISTS (SELECT 1 FROM public.student_guardians sg WHERE sg.tenant_id=r.tenant_id
        AND sg.guardian_id=g.id AND sg.student_id=r.learner_id)) AS verified,
      bool_or(r.state='disputed' OR (r.state IN ('active','narrowed') AND r.custody_restriction_ref IS NOT NULL)) AS held
    FROM public.learner_relationships r JOIN public.guardians g ON g.tenant_id=r.tenant_id AND g.user_id=${d.guardian_user_id}::uuid
    WHERE r.tenant_id=${a.tenantId}::uuid AND r.organization_id=${a.schoolId}::uuid AND r.learner_id=${d.student_id}::uuid
      AND r.purpose='guardian' AND ((r.party_type='guardian' AND r.party_id=g.id) OR (r.party_type='principal' AND r.party_id=g.user_id))`;
  if (!link?.verified || link.held !== false) refuse('GUARDIAN_SCOPE_DENIED');
}

export async function issueRecord(
  tx: Prisma.TransactionClient,
  a: AccessActor,
  d: AccessDraft,
  start: () => void,
) {
  if (d.target_kind === 'policy' || d.state === 'revoked') return null;
  const scope = { tenant_id: a.tenantId, organization_id: a.schoolId };
  if (!d.student_id) refuse('SUBJECT_NOT_FOUND');
  if (d.target_kind === 'accommodation') {
    start();
    const row = await tx.lms_accommodation_partitions.create({
      data: {
        ...scope,
        owner_ref: d.student_id,
        created_by: a.userId,
        operation_id: 'lms.access.publish',
        version_no: d.version_no,
        payload: { description: d.content },
      },
      select: { id: true },
    });
    return row.id;
  }
  if (
    !d.guardian_user_id ||
    !d.material_id ||
    !d.projection ||
    !d.release_profile_version
  )
    refuse('GUARDIAN_SCOPE_DENIED');
  const target = {
    ...scope,
    guardian_user_id: d.guardian_user_id,
    material_id: d.material_id,
    student_id: d.student_id,
    purpose: 'learning_content',
  };
  const existing = await tx.lms_material_guardian_grants.findFirst({
    where: { ...target, revoked_at: null },
  });
  if (existing) {
    if (existing.operation_id !== 'lms.access.publish')
      refuse('LEGACY_GRANT_REQUIRES_REVIEW');
    // Retire only our exact grant. Never widen a summary in place.
    start();
    const retired = await tx.$queryRaw<{ id: string }[]>`
      UPDATE public.lms_material_guardian_grants SET revoked_at=clock_timestamp(),revoked_by=${a.userId}::uuid
      WHERE tenant_id=${a.tenantId}::uuid AND organization_id=${a.schoolId}::uuid AND id=${existing.id}::uuid
        AND material_id=${d.material_id}::uuid AND student_id=${d.student_id}::uuid
        AND guardian_user_id=${d.guardian_user_id}::uuid AND purpose='learning_content'
        AND operation_id='lms.access.publish' AND revoked_at IS NULL RETURNING id`;
    if (retired.length !== 1) throw new Error('Access grant changed');
  }
  start();
  const row = await tx.lms_material_guardian_grants.create({
    data: {
      ...target,
      operation_id: 'lms.access.publish',
      projection: d.projection,
      release_profile_version: d.release_profile_version,
      granted_by: a.userId,
    },
    select: { id: true },
  });
  return row.id;
}
