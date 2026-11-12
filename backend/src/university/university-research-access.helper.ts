import type { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { ResearchProjectInScope } from './university-research-project-scope.helper';
import { findLivePanelRow } from './university-research-review.helper';
import type { ResearchRelationship } from './research-access.helper';

/**
 * FR-022 - the relationships the caller actually holds on one project, read from
 * the database inside tenant and school scope. A role label contributes nothing;
 * only a supervisor assignment or a live panel row becomes a relationship.
 * Student, examiner and appointment relationships have no source table yet and are
 * deliberately absent (see the open questions in the feature report).
 */
export async function loadActorRelationships(
  prisma: PrismaService,
  context: UniversityAuthorizationContext,
  project: ResearchProjectInScope,
): Promise<ResearchRelationship[]> {
  const staff = await prisma.staff.findFirst({
    where: {
      user_id: context.userId,
      tenant_id: context.tenantId,
      organization_id: project.organizationId,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!staff) return [];

  const relationships: ResearchRelationship[] = [];
  if (staff.id === project.supervisorId) {
    for (const purpose of ['supervision', 'draft_access'] as const)
      relationships.push({
        kind: 'supervisor_assigned',
        projectId: project.id,
        purpose,
        active: true,
      });
  }
  const panelRow = await findLivePanelRow(
    prisma,
    context.tenantId,
    project.organizationId,
    project.id,
    staff.id,
  );
  if (panelRow)
    relationships.push({
      kind: 'panel_under_review',
      projectId: project.id,
      purpose: 'proposal_review',
      active: true,
    });
  return relationships;
}
