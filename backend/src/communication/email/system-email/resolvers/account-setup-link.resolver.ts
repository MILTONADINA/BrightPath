/**
 * ACCOUNT_SETUP_LINK (ESE catalogue row 2): the emailed single-use
 * initial-password link for an invited identity.
 *
 * Source: the persisted SETUP `bff_ceremony_links` row named by the issuance
 * id — the link record the invited subject was actually issued. This class
 * also owns the one user-facing copy of the message so the caller that holds
 * the link and the resolver that renders it cannot disagree about subject or
 * body. It never authorizes a new subject or a cross-tenant mailbox: the
 * recipient is always the persisted row's own identity mailbox.
 */
import type {
  SystemEmailContext,
  SystemEmailResolution,
  SystemEmailResolver,
} from '../system-email-boundary.types';
import {
  ceremonyLinkMessage,
  resolveCeremonyLinkEmail,
  type CeremonyLinkMessage,
  type CeremonyLinkResolutionDeps,
  type CeremonyLinkTemplate,
} from './ceremony-link-resolution.helper';
import {
  resolveInvitationSetupEmail,
  type InvitationLinkResolutionDeps,
} from './invitation-setup-link-resolution.helper';

export const ACCOUNT_SETUP_LINK_TEMPLATE: CeremonyLinkTemplate = Object.freeze({
  templateVersion: 'identity-link-v1',
  subject: 'Set your BrightPath password',
  lead: 'Use this single-use link to set the password for your BrightPath account:',
});

export function accountSetupLinkMessage(url: string): CeremonyLinkMessage {
  return ceremonyLinkMessage(ACCOUNT_SETUP_LINK_TEMPLATE, url);
}

/** Reloads the exact source on every call; null refuses the send. */
export class AccountSetupLinkResolver implements SystemEmailResolver {
  constructor(
    private readonly deps: CeremonyLinkResolutionDeps,
    private readonly invitationDeps?: InvitationLinkResolutionDeps,
  ) {}

  resolve(context: SystemEmailContext): Promise<SystemEmailResolution | null> {
    // A held invitation never falls through to another source with a colliding id.
    if (this.invitationDeps?.custody.invitation(context.issuanceId)) {
      return resolveInvitationSetupEmail(
        context,
        this.invitationDeps,
        ACCOUNT_SETUP_LINK_TEMPLATE,
      );
    }
    return resolveCeremonyLinkEmail({
      purpose: 'ACCOUNT_SETUP_LINK',
      ceremonyPurpose: 'SETUP',
      template: ACCOUNT_SETUP_LINK_TEMPLATE,
      context,
      deps: this.deps,
    });
  }
}
