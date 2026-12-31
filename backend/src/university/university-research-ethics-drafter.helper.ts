/**
 * Feature 30 FR-064: the stored person an ethics approver is compared with.
 * The answer is a user account id, never a student or staff row id:
 * the protocol submitter is research_proposal_versions.actor_id (a staff row)
 * of a `submitted` transition read as staff.user_id, and the researcher is the
 * enrolled student's account, students.profile_id.
 *
 * The staff and student lookups predicate the tenant and a stored row (or the
 * user id, unique in staff) on purpose, not the project's school: a submitter
 * since transferred, or a student recorded at another school, would be missed,
 * and a miss here lets a person approve their own protocol. The project and
 * version reads carry the school.
 */
import type { PrismaService } from '../prisma/prisma.service';

export async function ethicsDrafterFor(
  prisma: PrismaService,
  approver: { tenantId: string; userId: string },
  project: { id: string; organizationId: string; studentId: string },
): Promise<string | null> {
  const { tenantId, userId } = approver;
  const submission = {
    tenant_id: tenantId,
    organization_id: project.organizationId,
    project_id: project.id,
    transition: 'submitted',
  };
  // Asked first: an approver who submitted any version is the drafter.
  const own = await prisma.staff.findFirst({
    where: { user_id: userId, tenant_id: tenantId },
    select: { id: true },
  });
  if (
    own &&
    (await prisma.research_proposal_versions.findFirst({
      where: { ...submission, actor_id: own.id },
      select: { id: true },
    }))
  ) {
    return userId;
  }
  const researcher = await prisma.students.findFirst({
    where: { id: project.studentId, tenant_id: tenantId },
    select: { profile_id: true },
  });
  if (researcher?.profile_id) return researcher.profile_id;
  const version = await prisma.research_proposal_versions.findFirst({
    where: submission,
    select: { actor_id: true },
  });
  if (!version) return null;
  const submitter = await prisma.staff.findFirst({
    where: { id: version.actor_id, tenant_id: tenantId },
    select: { user_id: true },
  });
  return submitter?.user_id ?? null;
}
