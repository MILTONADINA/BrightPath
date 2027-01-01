import {
  LMS_GUARDIAN_PURPOSE,
  guardianAccessVerdict,
} from './lms-content.helper';
import { PrismaService } from '../prisma/prisma.service';
import { decidedGuardianTerms } from './lms-guardian-decided.helper';
import { enrolledAudience } from './lms-material-audience.helper';

/** Bounds on the guardian read set (one guardian identity bounds each). */
const LINK_LIMIT = 500;
const GRANT_LIMIT = 1000;

/**
 * FR-003: the materials (and authorized projection of each) one guardian identity may read, derived per request from
 * ALL of: a profile that enables guardian reads for the material's school (release
 * 1: none does), a CURRENT student_guardians link, an unrevoked exact publication
 * grant for that learner/material/purpose (and, for a grant the governed
 * ceremony manages, the latest decision of its chain), and the learner still
 * being in the material's audience. Every failed check yields nothing, so a removed
 * relationship, wrong school, wrong purpose or revoked grant all deny the same way.
 */
export async function guardianGrantedProjections(
  prisma: PrismaService,
  tenantId: string,
  guardianUserId: string,
): Promise<Map<string, 'summary' | 'content'>> {
  const allowed = new Map<string, 'summary' | 'content'>();
  const enabledSchools = await prisma.lms_capability_profile.findMany({
    where: {
      tenant_id: tenantId,
      capability: 'materials',
      enabled: true,
      guardian_reads_enabled: true,
    },
    select: { organization_id: true, release_profile_version: true },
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
  const grants = await prisma.lms_material_guardian_grants.findMany({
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
  if (grants.length === 0) return allowed;
  const decided = await decidedGuardianTerms(
    prisma,
    tenantId,
    grants,
    new Date(),
  );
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
      publication_version_no: true,
    },
    take: GRANT_LIMIT,
  });
  const byId = new Map(materials.map((m) => [m.id, m]));
  for (const grant of grants) {
    const material = byId.get(grant.material_id);
    if (!material) continue;
    // A managed grant is what its latest decision says, for the publication
    // and release profile that decision named.
    const terms = decided.get(grant.id);
    if (terms === null) continue;
    if (
      terms &&
      (terms.publicationVersion !== material.publication_version_no ||
        !enabledSchools.some(
          (s) =>
            s.organization_id === material.organization_id &&
            s.release_profile_version === terms.releaseProfileVersion,
        ))
    )
      continue;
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
        // The ledger narrows the stored row and never widens it.
        grant:
          terms?.projection === 'summary'
            ? { ...grant, projection: 'summary' }
            : grant,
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
    if (inAudience) allowed.set(material.id, verdict.value.projection);
  }
  return allowed;
}

/** Ids of the materials a guardian may read (see guardianGrantedProjections). */
export async function guardianGrantedMaterialIds(
  prisma: PrismaService,
  tenantId: string,
  guardianUserId: string,
): Promise<string[]> {
  const granted = await guardianGrantedProjections(
    prisma,
    tenantId,
    guardianUserId,
  );
  return [...granted.keys()];
}
