import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CONDUCT_SAFETY_AUTHORITY_CAPABILITY,
  ConductDueProcessCapability,
} from '../../common/capabilities/conduct-due-process.capabilities';

const SAFETY_DENIED_MESSAGE = 'Safety capability required';
const SCHOOL_HIDDEN_MESSAGE = 'Incident not found';

/**
 * FR-002 / FR-014: a conduct capability is held by the authenticated actor
 * through an active school-scoped assignment row (a capability row, never a role
 * label and never a client-supplied identifier). With no assignment for that
 * school but one elsewhere in the tenant, the school is outside the actor's
 * scope and is reported as not found (404). With no assignment at all the actor
 * is refused (403) with `deniedMessage`. Returns the actor id.
 */
export async function assertCapabilityAssignment(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  organizationId: string,
  capability: ConductDueProcessCapability,
  deniedMessage: string,
  hiddenMessage: string = SCHOOL_HIDDEN_MESSAGE,
): Promise<string> {
  const base = {
    tenant_id: tenantId,
    user_id: actorId,
    capability,
    revoked_at: null,
  };
  const sameSchool = await prisma.conduct_safety_assignments.findFirst({
    where: { ...base, organization_id: organizationId },
    select: { id: true },
  });
  if (sameSchool) return actorId;

  const elsewhere = await prisma.conduct_safety_assignments.findFirst({
    where: base,
    select: { id: true },
  });
  if (elsewhere) throw new NotFoundException(hiddenMessage);
  throw new ForbiddenException(deniedMessage);
}

/** FR-002 / US-60.2: only a safety-authority assignment may record a measure. */
export function assertSafetyAuthority(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  organizationId: string,
): Promise<string> {
  return assertCapabilityAssignment(
    prisma,
    tenantId,
    actorId,
    organizationId,
    CONDUCT_SAFETY_AUTHORITY_CAPABILITY,
    SAFETY_DENIED_MESSAGE,
  );
}
