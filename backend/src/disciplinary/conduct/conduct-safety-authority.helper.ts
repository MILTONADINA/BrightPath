import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CONDUCT_SAFETY_AUTHORITY_CAPABILITY } from '../../common/capabilities/conduct-due-process.capabilities';

/** The only capability that may record an emergency protective measure. */
const SAFETY_CAPABILITY = CONDUCT_SAFETY_AUTHORITY_CAPABILITY;

const SAFETY_DENIED_MESSAGE = 'Safety capability required';
const SAFETY_SCHOOL_HIDDEN_MESSAGE = 'Incident not found';

/**
 * FR-002 / US-60.2: the safety authority is the authenticated actor, never a
 * client-supplied identifier. The actor must hold an active conduct safety
 * assignment for the learner's school (a capability row, not a role label).
 * With no assignment for that school but one elsewhere in the tenant, the
 * learner is outside the actor's scope and is reported as not found (404).
 * With no assignment at all the actor is refused (403). Returns the authority id.
 */
export async function assertSafetyAuthority(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  organizationId: string,
): Promise<string> {
  const sameSchool = await prisma.conduct_safety_assignments.findFirst({
    where: {
      tenant_id: tenantId,
      user_id: actorId,
      organization_id: organizationId,
      capability: SAFETY_CAPABILITY,
      revoked_at: null,
    },
    select: { id: true },
  });
  if (sameSchool) return actorId;

  const elsewhere = await prisma.conduct_safety_assignments.findFirst({
    where: {
      tenant_id: tenantId,
      user_id: actorId,
      capability: SAFETY_CAPABILITY,
      revoked_at: null,
    },
    select: { id: true },
  });
  if (elsewhere) throw new NotFoundException(SAFETY_SCHOOL_HIDDEN_MESSAGE);
  throw new ForbiddenException(SAFETY_DENIED_MESSAGE);
}
