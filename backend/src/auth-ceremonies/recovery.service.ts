import { Inject, Injectable, Logger } from '@nestjs/common';
import { exactInsensitive, soleMatch } from '../common/exact-identifier.helper';
import { normalizeBudgetIdentifier } from '../common/session-custody/budget-identifier.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  AuthAbuseBudgetService,
  ceremonyBudgetExhausted,
} from './auth-abuse-budget.service';
import { AuthCeremonyStore } from './auth-ceremony.store';
import {
  CEREMONY_CONFIG,
  requireCeremonyConfig,
} from './ceremony-config.provider';
import {
  keyedHash,
  newCeremonyToken,
  normalizeMailbox,
} from './ceremony-hash.helper';
import {
  type CeremonyConfig,
  type CeremonyConfigResult,
  type CeremonyPurpose,
  ceremonyTtlSeconds,
} from './ceremony-lifetimes.config';
import {
  CEREMONY_NOTIFIER,
  type CeremonyNotifier,
} from './identity-provider.adapter';

export interface CeremonyRequestContext {
  /** Exact request Origin; the artifact is bound to it. */
  origin: string;
  /** Network source for the coarse per-source ceiling only; never persisted in clear. */
  source: string;
}

/**
 * FR-003 / US-05.3 issuance half. PRE_PRINCIPAL class: the mailbox lookup is
 * deliberately global (email is unique across `public_users` and no tenant is
 * known before a principal exists); it reads only the id, and the response is
 * identical whether or not a live account matched.
 */
@Injectable()
export class RecoveryService {
  private readonly logger = new Logger(RecoveryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly budgets: AuthAbuseBudgetService,
    private readonly store: AuthCeremonyStore,
    @Inject(CEREMONY_CONFIG)
    private readonly configResult: CeremonyConfigResult,
    @Inject(CEREMONY_NOTIFIER) private readonly notifier: CeremonyNotifier,
  ) {}

  /** Identity-opaque: always `{ accepted: true }` unless a budget is exhausted. */
  async request(
    email: string,
    ctx: CeremonyRequestContext,
  ): Promise<{ accepted: true }> {
    const config = requireCeremonyConfig(this.configResult);
    const mailbox = normalizeMailbox(email);
    await this.chargeIssuance(config, 'recovery', mailbox, ctx.source);
    // Literal match, at most one: a wildcard address or two rows differing
    // only by case must never select an account (AUTH-003).
    const subject = soleMatch(
      await this.prisma.public_users.findMany({
        where: {
          email: exactInsensitive(mailbox),
          deleted_at: null,
          status: 'active',
        },
        select: { id: true },
        take: 2,
      }),
    );
    if (subject) {
      await this.issueAndSend(config, 'recovery', subject.id, mailbox, ctx);
    }
    return { accepted: true };
  }

  /**
   * Initial-password (setup) link for an invited subject. Called by the
   * invitation owner (feature 42), never from a public route.
   */
  async issueSetup(
    subjectUserId: string,
    mailbox: string,
    ctx: CeremonyRequestContext,
  ): Promise<void> {
    const config = requireCeremonyConfig(this.configResult);
    const normalized = normalizeMailbox(mailbox);
    await this.chargeIssuance(config, 'setup', normalized, ctx.source);
    await this.issueAndSend(config, 'setup', subjectUserId, normalized, ctx);
  }

  /**
   * Narrow to wide, stopping at the first exhausted budget (INV-SEC-123): the
   * strict budget is per (identifier, source) so an anonymous third party
   * cannot exhaust a victim's recovery from other addresses; the
   * identifier-only ceiling across all sources bounds mail to one mailbox;
   * then the coarse per-source and global ceilings. Counters only.
   */
  private async chargeIssuance(
    config: CeremonyConfig,
    purpose: CeremonyPurpose,
    mailbox: string,
    source: string,
  ): Promise<void> {
    const w = config.issuanceWindowSeconds;
    const budgetMailbox = normalizeBudgetIdentifier(mailbox);
    const allowed = await this.budgets.charge(config, [
      {
        scope: `${purpose}:pair`,
        subject: `${budgetMailbox}\u0000${source}`,
        limit: config.issuanceLimit,
        windowSeconds: w,
      },
      {
        scope: `${purpose}:source`,
        subject: source,
        limit: config.sourceLimit,
        windowSeconds: w,
      },
      {
        scope: `${purpose}:account`,
        subject: budgetMailbox,
        limit: config.issuanceLimit,
        windowSeconds: w,
      },
      {
        scope: `${purpose}:global`,
        subject: '',
        limit: config.globalLimit,
        windowSeconds: w,
      },
    ]);
    if (!allowed) throw ceremonyBudgetExhausted();
  }

  private async issueAndSend(
    config: CeremonyConfig,
    purpose: CeremonyPurpose,
    subjectUserId: string,
    mailbox: string,
    ctx: CeremonyRequestContext,
  ): Promise<void> {
    const token = newCeremonyToken();
    const expiresAt = await this.store.issue({
      purpose,
      subjectUserId,
      tokenHash: keyedHash(config.hashKey, `ceremony:${purpose}`, token),
      origin: ctx.origin,
      ttlSeconds: ceremonyTtlSeconds(config, purpose),
    });
    await this.store.event({
      ceremonyId: null,
      subjectUserId,
      kind: `${purpose}.issued`,
    });
    // A failed notification never fails or authorizes the ceremony (FR-003).
    void this.notifier
      .send({ purpose, mailbox, token, expiresAt })
      .then((sent) => {
        if (!sent)
          this.logger.warn(`ceremony notification not sent (${purpose})`);
      })
      .catch(() =>
        this.logger.warn(`ceremony notification failed (${purpose})`),
      );
  }
}
