import type { Prisma } from '@prisma/client';
import {
  LMS_GUARDIAN_PURPOSE,
  guardianAccessVerdict,
} from './lms-content.helper';

import { enrolledAudience } from './lms-material-audience.helper';
import { latestDecisionsOnGrants } from './lms-guardian-decisions.helper';

/** Bounds on the guardian read set (one guardian identity bounds each). */
const LINK_LIMIT = 500;
const GRANT_LIMIT = 1000;

/**
 * FR-003: the materials (and authorized projection of each) one guardian identity may read, derived per request from
 * ALL of: a profile that enables guardian reads for the material's school (release
 * 1: none does), a CURRENT student_guardians link, an unrevoked exact publication
 * grant for that learner/material/purpose, and the learner still being in the
 * material's audience. Every failed check yields nothing, so a removed
 * relationship, wrong school, wrong purpose or revoked grant all deny the same way.
 */
interface Approval {
  projection: 'summary' | 'content';
  organization_id: string;
  publication_version_no: number;
}
export async function guardianApprovals(
  prisma: Prisma.TransactionClient,
  tenantId: string,
  guardianUserId: string,
): Promise<Map<string, Approval>> {
  const allowed = new Map<string, Approval>();
  const enabledSchools = await prisma.lms_capability_profile.findMany({
    where: {
      tenant_id: tenantId,
      capability: 'materials',
      enabled: true,
      guardian_reads_enabled: true,
    },
    select: { organization_id: true },
    take: 200,
  });
  if (enabledSchools.length === 0) return allowed;
  const links = await prisma.student_guardians.findMany({
    where: {
      tenant_id: tenantId,
      guardians: { user_id: guardianUserId, tenant_id: tenantId },
      students: { tenant_id: tenantId, deleted_at: null },
    },
    select: { student_id: true },
    take: LINK_LIMIT,
  });
  const studentIds = [...new Set(links.map((link) => link.student_id))];
  if (studentIds.length === 0) return allowed;
  const candidates = await prisma.lms_material_guardian_grants.findMany({
    where: {
      tenant_id: tenantId,
      guardian_user_id: guardianUserId,
      revoked_at: null,
      purpose: LMS_GUARDIAN_PURPOSE,
      student_id: { in: studentIds },
      organization_id: { in: enabledSchools.map((s) => s.organization_id) },
    },
    take: GRANT_LIMIT,
  });
  const grants = await latestDecisionsOnGrants(
    prisma,
    tenantId,
    guardianUserId,
    candidates,
  );
  if (grants.length === 0) return allowed;
  const materials = await prisma.course_materials.findMany({
    where: {
      tenant_id: tenantId,
      id: { in: grants.map((grant) => grant.material_id) },
      publication_state: 'published',
    },
    select: {
      id: true,
      organization_id: true,
      class_id: true,
      course_id: true,
    },
    take: GRANT_LIMIT,
  });
  const byId = new Map(materials.map((m) => [m.id, m]));
  for (const grant of grants) {
    const material = byId.get(grant.material_id);
    if (!material) continue;
    const verdict = guardianAccessVerdict(
      {
        material_id: material.id,
        organization_id: material.organization_id,
        student_id: grant.student_id,
        guardian_user_id: guardianUserId,
        purpose: LMS_GUARDIAN_PURPOSE,
      },
      {
        profile_guardian_reads_enabled: true,
        relationship_current: studentIds.includes(grant.student_id),
        grant,
      },
    );
    if (!verdict.ok) continue;
    const audience = await enrolledAudience(prisma, tenantId, [
      grant.student_id,
    ]);
    const inAudience =
      (material.class_id !== null &&
        audience.classIds.includes(material.class_id)) ||
      (material.class_id === null &&
        material.course_id !== null &&
        audience.courseIds.includes(material.course_id));
    if (inAudience && allowed.get(material.id)?.projection !== 'summary') {
      allowed.set(material.id, {
        projection: verdict.value.projection,
        organization_id: grant.organization_id,
        publication_version_no: grant.publication_version,
      });
    }
  }
  return allowed;
}

export async function guardianGrantedProjections(
  prisma: Prisma.TransactionClient,
  tenantId: string,
  guardianUserId: string,
) {
  const approved = await guardianApprovals(prisma, tenantId, guardianUserId);
  return new Map([...approved].map(([id, grant]) => [id, grant.projection]));
}

/** Ids of the materials a guardian may read (see guardianGrantedProjections). */
export async function guardianGrantedMaterialIds(
  prisma: Prisma.TransactionClient,
  tenantId: string,
  guardianUserId: string,
  includeSummary = false,
): Promise<string[]> {
  const granted = await guardianGrantedProjections(
    prisma,
    tenantId,
    guardianUserId,
  );
  return [...granted].flatMap(([id, projection]) =>
    includeSummary || projection === 'content' ? [id] : [],
  );
}
