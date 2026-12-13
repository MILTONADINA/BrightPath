import type { Provider } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { roleGrantInvitationPorts } from '../auth/role-grants/role-grant-invitation.ports';
import { INVITATION_POLICY_PORTS } from './identity-invitation.ports';
import { invitationDeliveryBinding } from './invitation-capture-delivery.adapter';
import { inAppInvitationDelivery } from './invitation-in-app-delivery.adapter';

/**
 * The one binding of the invitation policy ports, shared by every module that
 * issues an invitation (IdentityModule, and DomainPersistenceModule for the
 * BP-TENANT-PROVISION-001 bootstrap-owner invitation), so there is never a
 * second invitation mechanism or a second delivery path.
 *
 * OWNER-GRANT-001: ceiling and acceptance grant from the role-grant store.
 * OWNER-INVITE-001 / owner ruling O10 (email off): delivery is in-app. The
 * issuing response carries the one-time link to the authenticated issuer
 * (INV-SEC-218/219); nothing is mailed. A local capture file is a
 * development-only alternative (INVITATION_CAPTURE_ENABLED). Without a valid
 * portal origin delivery refuses and the pending invitation is withdrawn
 * (FR-020).
 */
export const INVITATION_POLICY_PORTS_PROVIDER: Provider = {
  provide: INVITATION_POLICY_PORTS,
  useFactory: (prisma: PrismaService) => ({
    ...roleGrantInvitationPorts(prisma),
    ...invitationDeliveryBinding(process.env, inAppInvitationDelivery()),
  }),
  inject: [PrismaService],
};
