import { UnprocessableEntityException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { UserRole } from '../../auth/roles.decorator';
import {
  assertScopeCoversOrganization,
  resolveActorCapabilityOrganizationScope,
  type UserRoleScopeReader,
} from '../../common/organization-scope.helper';
import { ACTIVE_STATES } from '../recipient-link-rules.helper';
import { commError } from './comm-lifecycle-errors';

export const COMM_AUDIENCE_MEMBER_NOT_AVAILABLE =
  'COMM_AUDIENCE_MEMBER_NOT_AVAILABLE';

/** The FR-015 recipient-link read rule (recipient-link.controller.ts LINK_ROLES). */
const RECIPIENT_LINK_READ_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
];

export async function assertRecipientLinkSight(
  db: UserRoleScopeReader,
  tenantId: string,
  actorId: string,
  organizationId: string,
): Promise<void> {
  const scope = await resolveActorCapabilityOrganizationScope(
    db,
    tenantId,
    actorId,
    RECIPIENT_LINK_READ_ROLES,
  );
  assertScopeCoversOrganization(scope, organizationId);
}

export type AudienceMemberClient = Pick<
  Prisma.TransactionClient,
  'comm_recipient_relationships' | 'students' | 'guardians'
>;

/**
 * Every member is a current relationship of this tenant and purpose, to a learner
 * of this school, naming a guardian of this tenant. One answer for every reason,
 * so the refusal tells nothing about another school or tenant.
 */
export async function assertAudienceMembers(
  db: AudienceMemberClient,
  tenantId: string,
  organizationId: string,
  purpose: string,
  relationshipIds: string[],
  now: Date,
): Promise<void> {
  const links = await db.comm_recipient_relationships.findMany({
    where: {
      id: { in: relationshipIds },
      tenant_id: tenantId,
      purpose,
      state: { in: ACTIVE_STATES },
      effective_from: { lte: now },
      OR: [{ effective_to: null }, { effective_to: { gt: now } }],
    },
    select: { id: true, person_ref: true, learner_ref: true },
    take: relationshipIds.length,
  });
  const learnerIds = [...new Set(links.map((l) => l.learner_ref))];
  const learners = await db.students.findMany({
    where: {
      id: { in: learnerIds },
      tenant_id: tenantId,
      organization_id: organizationId,
      deleted_at: null,
    },
    select: { id: true },
    take: learnerIds.length,
  });
  const personIds = [...new Set(links.map((l) => l.person_ref))];
  const guardians = await db.guardians.findMany({
    where: { id: { in: personIds }, tenant_id: tenantId },
    select: { id: true },
    take: personIds.length,
  });
  const inSchool = new Set(learners.map((l) => l.id));
  const known = new Set(guardians.map((g) => g.id));
  if (
    relationshipIds.length === 0 ||
    links.length !== relationshipIds.length ||
    !links.every((l) => inSchool.has(l.learner_ref) && known.has(l.person_ref))
  ) {
    throw new UnprocessableEntityException(
      commError(COMM_AUDIENCE_MEMBER_NOT_AVAILABLE),
    );
  }
}
