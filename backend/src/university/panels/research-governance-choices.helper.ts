import {
  RESEARCH_CAPABILITY_IDS,
  type ResearchCapabilityId,
} from '../../common/capabilities/research-supervision.capabilities';
export const projectSchool = (tenant_id: string, organization_id: string) => ({
  tenant_id,
  student_program_enrollments: {
    is: { tenant_id, programs: { is: { tenant_id, organization_id } } },
  },
});
export const labels: Record<ResearchCapabilityId, string> = {
  'research.ethics.approve': 'Approve research ethics',
  'research.supervisor.assign': 'Assign supervisors',
  'research.result.issue': 'Issue research results',
  'research.examiner.appoint': 'Appoint examiners',
  'research.grant.issue': 'Issue data access grants',
};
export const capabilityChoices = (allowed: boolean) =>
  allowed
    ? RESEARCH_CAPABILITY_IDS.map((id) => ({ id, label: labels[id] }))
    : [];

import type { PrismaService } from '../../prisma/prisma.service';
export async function decisionMembers(
  db: PrismaService,
  tenant_id: string,
  organization_id: string,
  actor: string,
  ids: string[],
) {
  const members = await db.staff.findMany({
    where: {
      tenant_id,
      organization_id,
      deleted_at: null,
      user_id: { in: ids, not: actor },
    },
    select: { user_id: true },
    take: 100,
  });
  return db.profiles.findMany({
    where: { tenant_id, id: { in: members.map((row) => row.user_id) } },
    select: { id: true, full_name: true },
    take: 100,
  });
}
