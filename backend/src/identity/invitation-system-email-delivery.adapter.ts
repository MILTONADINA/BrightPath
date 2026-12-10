import type { SystemEmailBoundaryService } from '../communication/email/system-email/system-email-boundary.service';
import type { SystemEmailReleaseAdmission } from '../communication/email/system-email/system-email-release-admission.helper';
import type { SystemEmailLinkCustody } from '../communication/email/system-email/system-email-link-custody.helper';
import type { InvitationPolicyPorts } from './identity-invitation.ports';
import { invitationSetupUrl } from './invitation-setup-link-delivery.adapter';
import {
  invitationDeliveryOutcome,
  type InvitationDeliveryOutcome,
} from './invitation-delivery-outcome.helper';

/**
 * Dark until the compiled child definitions AND a signed ENABLED profile exist.
 * Reuses ACCOUNT_SETUP_LINK, its one resolver, reservation, budget and transport;
 * no generic mail effect, captured file or environment flag creates admission.
 */
export class InvitationSystemEmailDelivery {
  constructor(
    private readonly boundary: Pick<SystemEmailBoundaryService, 'send'>,
    private readonly custody: SystemEmailLinkCustody,
    private readonly admission: Pick<
      SystemEmailReleaseAdmission,
      'assertPurpose'
    >,
    private readonly origin: string,
  ) {}

  async deliver(
    args: Parameters<InvitationPolicyPorts['deliver']>[0],
  ): Promise<InvitationDeliveryOutcome> {
    if (!args.organizationId) return 'failed';
    const context = {
      kind: 'system',
      purpose: 'ACCOUNT_SETUP_LINK',
      issuanceId: args.invitationId,
    } as const;
    let held = false;
    let attempted = false;
    try {
      // Refusal before retaining a link or resolving any source.
      await this.admission.assertPurpose(context);
      this.custody.holdInvitation(args.invitationId, {
        url: invitationSetupUrl(this.origin, args.token),
        tenantId: args.tenantId,
        organizationId: args.organizationId,
        contactEmail: args.contactEmail,
      });
      held = true;
      attempted = true;
      return invitationDeliveryOutcome(await this.boundary.send(context));
    } catch {
      return attempted ? 'indeterminate' : 'failed';
    } finally {
      if (held) this.custody.release(args.invitationId);
    }
  }
}
