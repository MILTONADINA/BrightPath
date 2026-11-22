/**
 * PASSWORD_RECOVERY_LINK (ESE catalogue row 1): the emailed single-use
 * recovery link for an existing identity.
 *
 * Source: the persisted RECOVERY `bff_ceremony_links` row named by the
 * issuance id. This class also owns the one user-facing copy of the message so
 * the caller that holds the link and the resolver that renders it cannot
 * disagree about subject or body.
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

export const PASSWORD_RECOVERY_LINK_TEMPLATE: CeremonyLinkTemplate =
  Object.freeze({
    templateVersion: 'identity-link-v1',
    subject: 'Reset your BrightPath password',
    lead: 'Use this single-use link to reset your BrightPath password:',
  });

export function passwordRecoveryLinkMessage(url: string): CeremonyLinkMessage {
  return ceremonyLinkMessage(PASSWORD_RECOVERY_LINK_TEMPLATE, url);
}

/** Reloads the exact source on every call; null refuses the send. */
export class PasswordRecoveryLinkResolver implements SystemEmailResolver {
  constructor(private readonly deps: CeremonyLinkResolutionDeps) {}

  resolve(context: SystemEmailContext): Promise<SystemEmailResolution | null> {
    return resolveCeremonyLinkEmail({
      purpose: 'PASSWORD_RECOVERY_LINK',
      ceremonyPurpose: 'RECOVERY',
      template: PASSWORD_RECOVERY_LINK_TEMPLATE,
      context,
      deps: this.deps,
    });
  }
}
