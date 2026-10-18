import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  TRANSACTIONAL_MAIL_PORT,
  type TransactionalMailKind,
  type TransactionalMailPort,
} from './transactional-mail.port';
import { TRANSACTIONAL_MAIL_ORIGIN } from './transactional-mail.config';
import {
  plainField,
  renderTransactionalMail,
} from './transactional-mail.templates';

/** SENT: provider accepted. DISABLED: no provider, nothing attempted. FAILED: delivery in doubt. */
export type TransactionalMailResult = 'SENT' | 'DISABLED' | 'FAILED';

export interface LinkMailInput {
  to: string;
  /** The single-use token; it travels only in the link's URL fragment. */
  token: string;
  expiresAt: Date;
  schoolName?: string | null;
  recipientName?: string | null;
  role?: string | null;
}

export interface NoticeMailInput {
  to: string;
  schoolName?: string | null;
  recipientName?: string | null;
  at?: Date;
}

const ADDRESS = /^[^\s@<>(),;:"\\[\]]{1,64}@[^\s@<>(),;:"\\[\]]{1,255}$/;
/** Ceremony tokens are `keyId.base64url`; invitation tokens are 64 hex characters. */
const TOKEN = /^[A-Za-z0-9_.-]{16,160}$/;
const ROUTES = {
  account_setup: '/set-password',
  invitation: '/accept-invitation',
  password_recovery: '/reset-password',
} as const;

/**
 * INV-SEC-031: the ONE operation that composes and sends account-setup,
 * invitation, password-recovery and password-changed mail. Links are built
 * here, only from the configured portal origin and a fixed route, with the
 * token in the URL fragment (never a path or query a server log could retain).
 * The operation validates the recipient, renders escaped content, calls the
 * provider port and returns a three-valued result. It never logs an address,
 * a link, a token or a message body.
 */
@Injectable()
export class TransactionalMailService {
  private readonly logger = new Logger(TransactionalMailService.name);

  constructor(
    @Inject(TRANSACTIONAL_MAIL_PORT)
    private readonly port: TransactionalMailPort,
    @Inject(TRANSACTIONAL_MAIL_ORIGIN) private readonly origin: string | null,
  ) {}

  /** False while no provider is enabled: callers must not issue links they cannot deliver. */
  get enabled(): boolean {
    return this.port.enabled && this.origin !== null;
  }

  sendAccountSetup(input: LinkMailInput): Promise<TransactionalMailResult> {
    return this.sendLink('account_setup', input);
  }

  sendInvitation(input: LinkMailInput): Promise<TransactionalMailResult> {
    return this.sendLink('invitation', input);
  }

  sendPasswordRecovery(input: LinkMailInput): Promise<TransactionalMailResult> {
    return this.sendLink('password_recovery', input);
  }

  /** Security notice after a completed credential change. */
  sendPasswordChanged(
    input: NoticeMailInput,
  ): Promise<TransactionalMailResult> {
    return this.dispatch('password_changed', input.to, () =>
      renderTransactionalMail('password_changed', {
        schoolName: plainField(
          input.schoolName ?? process.env.SCHOOL_NAME,
          'BrightPath',
        ),
        recipientName: input.recipientName ?? null,
        role: null,
        link: null,
        at: input.at ?? new Date(),
      }),
    );
  }

  private sendLink(
    kind: keyof typeof ROUTES,
    input: LinkMailInput,
  ): Promise<TransactionalMailResult> {
    return this.dispatch(kind, input.to, () => {
      if (!TOKEN.test(input.token)) throw new Error('Mail token is invalid');
      return renderTransactionalMail(kind, {
        schoolName: plainField(
          input.schoolName ?? process.env.SCHOOL_NAME,
          'BrightPath',
        ),
        recipientName: input.recipientName ?? null,
        role: input.role ?? null,
        link: `${this.origin}${ROUTES[kind]}#token=${input.token}`,
        at: input.expiresAt,
      });
    });
  }

  private async dispatch(
    kind: TransactionalMailKind,
    to: string,
    render: () => ReturnType<typeof renderTransactionalMail>,
  ): Promise<TransactionalMailResult> {
    if (!this.enabled) return 'DISABLED';
    const address = typeof to === 'string' ? to.trim() : '';
    if (address.length > 254 || !ADDRESS.test(address)) {
      this.logger.warn(`Mail ${kind} refused: recipient is not one mailbox`);
      return 'FAILED';
    }
    try {
      const outcome = await this.port.send({
        kind,
        to: address,
        ...render(),
      });
      if (outcome.status === 'FAILED')
        this.logger.warn(`Mail ${kind} was not confirmed by the provider`);
      return outcome.status === 'SENT'
        ? 'SENT'
        : outcome.status === 'DISABLED'
          ? 'DISABLED'
          : 'FAILED';
    } catch {
      // Never surface provider detail: it can carry the recipient or payload.
      this.logger.warn(`Mail ${kind} failed before confirmation`);
      return 'FAILED';
    }
  }
}
