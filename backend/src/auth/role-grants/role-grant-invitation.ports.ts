import type { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import type { InvitationPolicyPorts } from '../../identity/identity-invitation.ports';
import { roleFromCeilingRef } from './first-school-role.catalogue';
import type { RoleGrantClient } from './role-grant.resolver';
import {
  assertGranteeInTenant,
  assertLeafSchool,
  grantorAuthorized,
  roleGrantDigest,
  type RoleGrantTx,
} from './role-grant-rules.helper';
import { writeRoleGrant } from './role-grant-issue.helper';

/**
 * The OWNER-GRANT-001 grant template for invitations (BP-INVITATION-ISSUE-001,
 * BP-INVITATION-ACCEPT-001). An invitation's ceiling ref names exactly one
 * school role (`ceiling:<role>`):
 * - the inviter must currently be a grantor of that role at that school,
 *   both when issuing and again inside the acceptance transaction;
 * - acceptance writes exactly that role's grant through the same store and
 *   the same write path as BP-GRANT-ISSUE-001 (self-grant, duplicate and
 *   duty-conflict refusals included). Any refusal answers null, so the
 *   acceptance rolls back instead of consuming without a grant;
 * - a ceiling ref naming anything else answers false / null.
 * Inviter-side separation of duties has no Option A rule (the grantee-side
 * duty conflict is checked at acceptance, when the grantee is known).
 * Delivery stays unconfigured (no provider adapter: OWNER-PROVIDER-001).
 */
export function roleGrantInvitationPorts(
  prisma: RoleGrantClient,
  clock: () => Date = () => new Date(),
): InvitationPolicyPorts {
  return {
    async withinInviterCeiling(
      { tenantId, inviterId, organizationId, capabilityCeilingRef },
      tx,
    ) {
      const role = roleFromCeilingRef(capabilityCeilingRef);
      if (!role) return false;
      const grantor = await grantorAuthorized(tx ?? prisma, {
        actorId: inviterId,
        role,
        tenantId,
        organizationId,
        sessionTenantId: tenantId,
        now: clock(),
      });
      return grantor !== null;
    },
    separationOfDutyClear: () => Promise.resolve(true),
    deliver: () => Promise.resolve('failed'),
    async grantOnAcceptance(rawTx: Prisma.TransactionClient, args) {
      const role = roleFromCeilingRef(args.capabilityCeilingRef);
      if (!role) return null;
      const tx = rawTx as unknown as RoleGrantTx;
      const now = clock();
      try {
        const grantor = await grantorAuthorized(tx, {
          actorId: args.inviterId,
          role,
          tenantId: args.tenantId,
          organizationId: args.organizationId,
          sessionTenantId: args.tenantId,
          now,
        });
        if (!grantor) return null;
        await assertLeafSchool(tx, args.tenantId, args.organizationId);
        // The grantee must already belong to the invitation's tenant: the
        // grant write itself predicates it, whatever the caller verified.
        await assertGranteeInTenant(tx, args.tenantId, args.subjectId);
        const grant = await writeRoleGrant(tx, {
          tenantId: args.tenantId,
          organizationId: args.organizationId,
          principalId: args.subjectId,
          role,
          grantedBy: args.inviterId,
          effectiveFrom: now,
          effectiveTo: null,
          intentId: args.invitationId,
          digest: roleGrantDigest('role_grant.invitation', {
            invitation_id: args.invitationId,
            role,
          }),
          now,
          auditAction: 'access.role_grant.issued_on_invitation',
        });
        return grant.id;
      } catch (error) {
        // A rule refusal (self-grant, duplicate, duty conflict, not a leaf)
        // rolls the acceptance back; anything else propagates.
        if (error instanceof DomainException) return null;
        throw error;
      }
    },
  };
}
