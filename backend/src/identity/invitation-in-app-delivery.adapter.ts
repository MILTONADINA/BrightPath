import {
  type InvitationPolicyPorts,
  UNCONFIGURED_INVITATION_PORTS,
} from './identity-invitation.ports';
import { setupLinkOrigin } from './invitation-setup-link-delivery.adapter';

type DeliveryPort = Pick<InvitationPolicyPorts, 'deliver' | 'inApp'>;

/**
 * INV-SEC-219: in-app delivery (owner ruling O10, email off). The one-time link
 * is returned to the authenticated issuer in the issuing response (INV-SEC-218),
 * so this port performs no external effect and holds no token. It answers
 * 'sent' only when a valid https portal origin is configured, i.e. only when
 * the response can carry a link a person can open; otherwise the issue path
 * withdraws the pending invitation (FR-020). The own-property `deliver` keeps
 * it through the provider's object spread.
 */
export function inAppInvitationDelivery(
  env: Readonly<Record<string, string | undefined>> = process.env,
): DeliveryPort {
  const origin = setupLinkOrigin(env.BFF_PORTAL_ORIGIN);
  return origin
    ? { deliver: () => Promise.resolve('sent'), inApp: true }
    : {
        deliver: (args) => UNCONFIGURED_INVITATION_PORTS.deliver(args),
        inApp: true,
      };
}
