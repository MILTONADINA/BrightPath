import type { Provider } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { roleGrantInvitationPorts } from '../auth/role-grants/role-grant-invitation.ports';
import {
  INVITATION_POLICY_PORTS,
  type InvitationPolicyPorts,
} from './identity-invitation.ports';
import { invitationDeliveryBinding } from './invitation-capture-delivery.adapter';
import { invitationSetupDeliveryBinding } from './invitation-setup-link-delivery.adapter';
import { setupLinkOrigin } from './invitation-setup-link-delivery.adapter';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import { SystemEmailBoundaryService } from '../communication/email/system-email/system-email-boundary.service';
import { SystemEmailLinkCustody } from '../communication/email/system-email/system-email-link-custody.helper';
import { SystemEmailReleaseAdmission } from '../communication/email/system-email/system-email-release-admission.helper';
import { InvitationSystemEmailDelivery } from './invitation-system-email-delivery.adapter';

/**
 * The one binding of the invitation policy ports, shared by every module that
 * issues an invitation (IdentityModule, and DomainPersistenceModule for the
 * BP-TENANT-PROVISION-001 bootstrap-owner invitation), so there is never a
 * second invitation mechanism or a second delivery path.
 *
 * OWNER-GRANT-001: ceiling and acceptance grant from the role-grant store.
 * OWNER-INVITE-001: restricted delivery reuses the admitted system-mail
 * boundary. Development keeps the existing tenant email/capture binding;
 * capture remains forbidden in restricted runtimes. No origin or child
 * admission means refusal; a known failed send withdraws the pending link.
 */
export const INVITATION_POLICY_PORTS_PROVIDER: Provider = {
  provide: INVITATION_POLICY_PORTS,
  useFactory: (
    prisma: PrismaService,
    email: EmailService,
    boundary: SystemEmailBoundaryService,
    custody: SystemEmailLinkCustody,
    admission: SystemEmailReleaseAdmission,
  ) => {
    const delivery = invitationDeliveryBinding(
      process.env,
      invitationSetupDeliveryBinding(email, prisma, process.env),
    );
    const origin = setupLinkOrigin(process.env.BFF_PORTAL_ORIGIN);
    const guarded =
      isReleaseRestrictedRuntime(process.env) && origin
        ? new InvitationSystemEmailDelivery(
            boundary,
            custody,
            admission,
            origin,
          )
        : delivery;
    return {
      ...roleGrantInvitationPorts(prisma),
      deliver: (args: Parameters<InvitationPolicyPorts['deliver']>[0]) =>
        guarded.deliver(args),
    };
  },
  inject: [
    PrismaService,
    EmailService,
    SystemEmailBoundaryService,
    SystemEmailLinkCustody,
    SystemEmailReleaseAdmission,
  ],
};
