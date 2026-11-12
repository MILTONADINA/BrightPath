/**
 * FR-015 / US-20.3 (BP-ICT-SUPPORT-TICKET-AC-001): a ticket cannot escalate to
 * identity recovery, impersonation or production access.
 *
 * A ticket whose category or text asks for a password reset, account
 * takeover, "log in as", impersonation, a secret or a production deploy is
 * accepted ONLY as an incident record. The classification is stored for the
 * technician's information; nothing in this module (or any consumer) routes a
 * ticket into a recovery, impersonation, secret or production operation. The
 * excluded authorities in ict-support.capabilities.ts are not reachable from a
 * ticket by construction: there is no code path from here to them.
 */
import type { IctTicketEscalationClass } from '../dto/ict-ticket-vocabulary';

const RULES: ReadonlyArray<{
  cls: Exclude<IctTicketEscalationClass, 'NONE'>;
  pattern: RegExp;
}> = [
  {
    cls: 'IMPERSONATION_REQUEST',
    pattern:
      /\b(?:log(?:ged)?[\s-]?in as|sign(?:ed)?[\s-]?in as|act as|impersonat\w*|switch (?:to|into) (?:their|his|her|the user'?s?) account|access (?:their|his|her|another user'?s?) account|account takeover|take over (?:the |their |his |her )?account)\b/i,
  },
  {
    cls: 'IDENTITY_RECOVERY_REQUEST',
    pattern:
      /\b(?:reset (?:my |the |their |his |her |a )?password|password reset|forgot (?:my |the )?password|recover (?:my |the |their |his |her )?(?:account|login|identity)|account recovery|unlock (?:my |the |their )?account|disable (?:mfa|2fa|two[- ]factor)|remove (?:mfa|2fa|two[- ]factor)|change (?:their|his|her) (?:email|password|phone))\b/i,
  },
  {
    cls: 'PRODUCTION_ACCESS_REQUEST',
    pattern:
      /\b(?:deploy\w* (?:to |in |on )?(?:prod|production|live)|production (?:access|deploy\w*|database|db|server|console)|prod (?:access|deploy\w*|db)|release (?:to|in) production|activate (?:the )?(?:provider|integration|production))\b/i,
  },
  {
    cls: 'SECRET_REQUEST',
    pattern:
      /\b(?:(?:send|give|share|show|tell) (?:me )?(?:the |a |their )?(?:password|api key|secret|token|credentials?|private key)|what is (?:the|their) password|provider (?:secret|key|credentials?))\b/i,
  },
];

/**
 * Classify a ticket's request. Deterministic: the first matching rule in the
 * order above wins. Inputs are the already-screened values.
 */
export function classifyIctTicketEscalation(input: {
  title: string | null | undefined;
  description: string | null | undefined;
}): IctTicketEscalationClass {
  const text = `${input.title ?? ''}\n${input.description ?? ''}`;
  for (const rule of RULES) {
    if (rule.pattern.test(text)) return rule.cls;
  }
  return 'NONE';
}

export const ICT_INCIDENT_ONLY_NOTICE =
  'This request was recorded as an incident only. Password resets, account recovery, signing in as another user, secrets and production changes are handled outside the ICT helpdesk.';

/** True when the class must be held as an incident record only. */
export function isIncidentOnly(cls: IctTicketEscalationClass): boolean {
  return cls !== 'NONE';
}
