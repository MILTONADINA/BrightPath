import type { Provider } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { roleGrantInvitationPorts } from '../auth/role-grants/role-grant-invitation.ports';
import { INVITATION_POLICY_PORTS } from './identity-invitation.ports';
import { invitationDeliveryBinding } from './invitation-capture-delivery.adapter';
import { invitationSetupDeliveryBinding } from './invitation-setup-link-delivery.adapter';

/**
 * The one binding of the invitation policy ports, shared by every module that
 * issues an invitation (IdentityModule, and DomainPersistenceModule for the
 * BP-TENANT-PROVISION-001 bootstrap-owner invitation), so there is never a
 * second invitation mechanism or a second delivery path.
 *
 * OWNER-GRANT-001: ceiling and acceptance grant from the role-grant store.
 * OWNER-INVITE-001: delivery emails the tenant invitation link through the
 * single email operation (LB-17), or writes the local capture file when
 * INVITATION_CAPTURE_ENABLED is set; without a portal origin it refuses and
 * the issue path withdraws the pending invitation (FR-020).
 */
export const INVITATION_POLICY_PORTS_PROVIDER: Provider = {
  provide: INVITATION_POLICY_PORTS,
  useFactory: (prisma: PrismaService, email: EmailService) => ({
    ...roleGrantInvitationPorts(prisma),
    ...invitationDeliveryBinding(
      process.env,
      invitationSetupDeliveryBinding(email, prisma, process.env),
    ),
  }),
  inject: [PrismaService, EmailService],
};
