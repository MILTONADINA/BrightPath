/**
 * INV-SEC-031: the one provider boundary for account-setup, invitation and
 * password-recovery mail. Application code depends only on this interface; the
 * concrete provider is selected by explicit server configuration and is
 * DISABLED unless the owner's provider decision has been applied. An adapter
 * never learns why a message is sent and never logs a message body, a link or a
 * token.
 */
export type TransactionalMailKind =
  'account_setup' | 'invitation' | 'password_recovery' | 'password_changed';

export interface TransactionalMailMessage {
  kind: TransactionalMailKind;
  /** Exactly one mailbox address; validated by the operation before any adapter. */
  to: string;
  subject: string;
  html: string;
  text: string;
}

/**
 * SENT: the provider accepted the message (not a delivery receipt).
 * DISABLED: no provider is enabled; nothing was attempted.
 * FAILED: not confirmed sent. A provider refusal and a lost response are
 * indistinguishable to the caller, so callers treat it as delivery in doubt.
 */
export type TransactionalMailOutcome =
  | { status: 'SENT'; providerMessageId: string | null }
  | { status: 'DISABLED' }
  | { status: 'FAILED' };

export type TransactionalMailProviderName = 'disabled' | 'capture' | 'resend';

export interface TransactionalMailPort {
  readonly provider: TransactionalMailProviderName;
  /** False only for the disabled adapter: callers skip issuing links they cannot deliver. */
  readonly enabled: boolean;
  send(message: TransactionalMailMessage): Promise<TransactionalMailOutcome>;
}

/** Nest DI token for the selected adapter. */
export const TRANSACTIONAL_MAIL_PORT = 'TRANSACTIONAL_MAIL_PORT';
