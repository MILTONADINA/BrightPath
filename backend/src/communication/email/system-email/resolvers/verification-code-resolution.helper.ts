/**
 * Slice C: one purpose-bound resolution for an emailed one-time verification
 * code.
 *
 * Authority is loaded from the server, never from request input: the durable
 * `verification_codes` row named by the challenge id supplies the purpose
 * namespace, the mailbox and the expiry; the code itself is only the secret
 * held in process for exactly this challenge (INV-SEC-062 persists a keyed
 * digest, so it is never reconstructed from the hash). Anything missing —
 * unknown, consumed, expired, foreign namespace, malformed mailbox, unapproved
 * origin, or lost secret — yields null, so the boundary denies and no provider
 * is called.
 *
 * One challenge row is one delivery generation: a resend mints a new row, so
 * this source admits exactly one effect at generation 0 (the store's
 * (purpose, source_id, generation) reservation then makes transport replays
 * resolve to that effect instead of a second send).
 */
import type { RedirectAllowlistService } from '../../../../common/security-content/redirect-allowlist.service';
import {
  admitPortalReturnTarget,
  isRedirectRefusal,
} from '../../../../common/security-content/return-target.helper';
import type { SystemEmailCodeCustody } from '../system-email-code-custody.helper';
import type {
  SystemEmailContext,
  SystemEmailResolution,
} from '../system-email-boundary.types';
import type { SystemEmailPurpose } from '../system-email-issuance.types';

/** One challenge row is one code issuance. */
const FIRST_GENERATION = 0;

export interface VerificationCodeMessage {
  readonly subject: string;
  readonly html: string;
  readonly text: string;
}

export interface VerificationCodeTemplate {
  readonly version: string;
  render(code: string): VerificationCodeMessage;
}

export interface VerificationCodeSourceRow {
  readonly id: string;
  readonly identifier: string;
  readonly verified: boolean | null;
  readonly expires_at: Date;
}

export interface VerificationCodeSourceDb {
  readonly verification_codes: {
    findFirst(args: {
      readonly where: { readonly id: string };
      readonly select: {
        readonly id: true;
        readonly identifier: true;
        readonly verified: true;
        readonly expires_at: true;
      };
    }): Promise<VerificationCodeSourceRow | null>;
  };
}

export interface VerificationCodeResolutionDeps {
  readonly db: VerificationCodeSourceDb;
  readonly custody: Pick<SystemEmailCodeCustody, 'take'>;
  readonly redirects: Pick<RedirectAllowlistService, 'assertRedirectAllowed'>;
  readonly portalBaseUrl: () => string;
  readonly now?: () => number;
}

export interface VerificationCodeResolutionInput {
  readonly purpose: SystemEmailPurpose;
  readonly template: VerificationCodeTemplate;
  /** Purpose-owned parse of the stored identifier; null refuses the send. */
  readonly mailboxFromIdentifier: (identifier: string) => string | null;
  readonly context: SystemEmailContext;
  readonly deps: VerificationCodeResolutionDeps;
}

/**
 * The approved portal origin recorded for a message that carries no link: the
 * code is entered on the portal, so that origin is admitted through the exact
 * redirect allowlist like every other server-made portal target.
 */
async function admittedPortalOrigin(
  deps: VerificationCodeResolutionDeps,
  now: Date,
): Promise<string | null> {
  try {
    const base = await admitPortalReturnTarget(
      deps.redirects,
      deps.portalBaseUrl(),
      '/',
      now,
    );
    const url = new URL(base);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    return url.origin;
  } catch (error) {
    // A refused target sends nothing; any other failure stays visible.
    if (isRedirectRefusal(error)) return null;
    throw error;
  }
}

export async function resolveVerificationCodeEmail(
  input: VerificationCodeResolutionInput,
): Promise<SystemEmailResolution | null> {
  const { purpose, template, mailboxFromIdentifier, context, deps } = input;
  if (context.purpose !== purpose) return null;
  // No held code means the secret is lost; a code is never rebuilt from its hash.
  const code = deps.custody.take(context.issuanceId);
  if (!code) return null;
  const nowMs = (deps.now ?? Date.now)();
  let row: VerificationCodeSourceRow | null;
  try {
    row = await deps.db.verification_codes.findFirst({
      where: { id: context.issuanceId },
      select: {
        id: true,
        identifier: true,
        verified: true,
        expires_at: true,
      },
    });
  } catch {
    return null;
  }
  // Reloaded row is re-checked here too: a datastore that returns a consumed,
  // expired or foreign row still authorises nothing.
  if (
    !row ||
    row.id !== context.issuanceId ||
    row.verified === true ||
    !(row.expires_at instanceof Date) ||
    !(row.expires_at.getTime() > nowMs)
  )
    return null;
  const recipient = mailboxFromIdentifier(row.identifier);
  if (!recipient) return null;
  const origin = await admittedPortalOrigin(deps, new Date(nowMs));
  if (!origin) return null;
  const message = template.render(code);
  return {
    purpose,
    issuanceId: context.issuanceId,
    sourceId: row.id,
    generation: FIRST_GENERATION,
    expiresAt: row.expires_at,
    admitted: true,
    recipient,
    subject: message.subject,
    html: message.html,
    text: message.text,
    origin,
    templateVersion: template.version,
  };
}
