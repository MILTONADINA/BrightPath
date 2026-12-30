import {
  LMS_GUARDIAN_PURPOSE,
  guardianAccessVerdict,
} from './lms-content.helper';
import { PrismaService } from '../prisma/prisma.service';
import { enrolledAudience } from './lms-material-audience.helper';
import { currentGuardianGrant } from './access-grants/decision-receipt';
import { guardianChain } from './access-grants/guardian-context';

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
 * The grant row only nominates: the LATEST decision on its chain decides whether
 * it still applies and with which projection. A row with no decision yields nothing.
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
  const chainOf = (grant: (typeof grants)[number]) =>
    guardianChain({
      materialId: grant.material_id,
      studentId: grant.student_id,
      guardianUserId,
      purpose: grant.purpose,
    });
  // One row per chain: its latest decision.
  const decisions = await prisma.lms_guardian_grant_decisions.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: { in: enabledSchools.map((s) => s.organization_id) },
      chain_id: { in: grants.map(chainOf) },
    },
    orderBy: [
      { organization_id: 'asc' },
      { chain_id: 'asc' },
      { version_no: 'desc' },
    ],
    distinct: ['organization_id', 'chain_id'],
    take: GRANT_LIMIT,
  });
  const now = new Date();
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
    const chain = chainOf(grant);
    const latest = decisions.find(
      (row) =>
        row.organization_id === grant.organization_id && row.chain_id === chain,
    );
    const current = latest && currentGuardianGrant(latest, now);
    const profileVersion = enabledSchools.find(
      (s) => s.organization_id === grant.organization_id,
    )?.release_profile_version;
    if (
      !current ||
      current.recordRef !== grant.id ||
      current.target.publicationVersion !== material.publication_version_no ||
      current.target.releaseProfileVersion !== profileVersion
    )
      continue;
    const audience = await enrolledAudience(prisma, tenantId, [
      grant.student_id,
    ]);
    const inAudience =
      (material.class_id !== null &&
        audience.classIds.includes(material.class_id)) ||
      (material.class_id === null &&
        material.course_id !== null &&
        audience.courseIds.includes(material.course_id));
    if (!inAudience) continue;
    // Two linked learners may grant one material: keep the wider projection.
    if (allowed.get(material.id) !== 'content')
      allowed.set(material.id, current.target.projection);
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
