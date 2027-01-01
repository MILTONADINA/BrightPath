import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { ResearchGovernanceCommand } from './research-governance-command';

/** A row the owner recorded outside the ledger is ended in place of a
 * superseding decision. The row is read and matched, never rewritten.
 */
async function outOfLedgerResource(
  tx: Prisma.TransactionClient,
  tenantId: string,
  c: ResearchGovernanceCommand,
  resourceId: string,
) {
  const scope = {
    id: resourceId,
    tenant_id: tenantId,
    organization_id: c.organizationId,
  };
  let row: { id: string } | null = null;
  if (c.action === 'end' && c.projectId) {
    const seat = await tx.research_panel_members.findFirst({
      where: { ...scope, project_id: c.projectId },
      select: { id: true, staff_id: true },
    });
    // The named person must be the one the row seats. Their staff record may
    // be closed or moved since: the school predicate is on the row itself.
    const holder =
      seat &&
      (await tx.staff.findFirst({
        where: {
          id: seat.staff_id,
          tenant_id: tenantId,
          user_id: c.subjectUserId,
        },
        select: { id: true },
      }));
    row = holder ? seat : null;
  } else if (c.action === 'revoke' && c.capability) {
    row = await tx.research_capability_grants.findFirst({
      where: { ...scope, user_id: c.subjectUserId, capability: c.capability },
      select: { id: true },
    });
  }
  // A ledger row has its own base (supersedes_id), and one ending is enough.
  const recorded = await tx.research_governance_decisions.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: c.organizationId,
      resource_id: resourceId,
    },
    select: { id: true },
  });
  if (!row || recorded) {
    throw new ConflictException({ code: 'RESEARCH_GOVERNANCE_BASE_CONFLICT' });
  }
  return row.id;
}

export async function governanceResource(
  tx: Prisma.TransactionClient,
  tenantId: string,
  actorId: string,
  c: ResearchGovernanceCommand,
  staffId: string | null,
) {
  if (c.supersedesId) {
    const previous = await tx.research_governance_decisions.findFirst({
      where: {
        id: c.supersedesId,
        tenant_id: tenantId,
        organization_id: c.organizationId,
        subject_user_id: c.subjectUserId,
        project_id: c.projectId ?? null,
        capability: c.capability ?? null,
        action: c.action === 'end' ? 'appoint' : 'issue',
      },
    });
    if (
      !previous ||
      c.validFrom < previous.valid_from ||
      c.validFrom >= previous.valid_to ||
      c.validTo.getTime() !== previous.valid_to.getTime()
    ) {
      throw new ConflictException({
        code: 'RESEARCH_GOVERNANCE_BASE_CONFLICT',
      });
    }
    if (previous.actor_id.toLowerCase() === actorId.toLowerCase())
      throw new ForbiddenException('Another approver must end the decision');
    return previous.resource_id;
  }
  if (c.resourceId) {
    return outOfLedgerResource(tx, tenantId, c, c.resourceId);
  }
  if (c.action === 'appoint' && c.projectId && staffId) {
    return (
      await tx.research_panel_members.create({
        data: {
          tenant_id: tenantId,
          organization_id: c.organizationId,
          project_id: c.projectId,
          staff_id: staffId,
          valid_from: c.validFrom,
          valid_to: c.validTo,
        },
      })
    ).id;
  }
  if (c.action === 'issue' && c.capability) {
    return (
      await tx.research_capability_grants.create({
        data: {
          tenant_id: tenantId,
          organization_id: c.organizationId,
          user_id: c.subjectUserId,
          capability: c.capability,
          valid_from: c.validFrom,
          valid_to: c.validTo,
          recorded_by: actorId,
        },
      })
    ).id;
  }
  throw new ConflictException({ code: 'RESEARCH_GOVERNANCE_BASE_CONFLICT' });
}
