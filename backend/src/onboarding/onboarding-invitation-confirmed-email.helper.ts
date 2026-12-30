import {
  readConfirmedProviderEmail,
  type ConfirmedEmailReader,
} from '../auth/confirmed-provider-email.helper';
import { InvitationAcceptanceGuardError } from './onboarding-invitation-acceptance.guard';

export const UNCONFIRMED_ACCOUNT_ADDRESS =
  'The account address is not confirmed for this invitation';

/**
 * AUTH-004: an invitation addressed to a mailbox is redeemed only by the
 * subject whose provider-confirmed address is that mailbox. The token email
 * claim only pre-filters; it is never proof of control. Runs inside the claim
 * transaction; a mismatch rolls it back through the generic failure body.
 */
export async function assertInvitedAddressConfirmed(
  tx: ConfirmedEmailReader,
  invitation: { email?: string | null },
  subjectId: string,
): Promise<void> {
  const invited = invitation.email?.trim().toLowerCase();
  if (!invited) return;
  const confirmed = await readConfirmedProviderEmail(tx, subjectId);
  if (confirmed !== invited) {
    throw new InvitationAcceptanceGuardError(UNCONFIRMED_ACCOUNT_ADDRESS);
  }
}
