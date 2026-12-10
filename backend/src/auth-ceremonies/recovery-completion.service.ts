import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  AuthAbuseBudgetService,
  ceremonyBudgetExhausted,
  ceremonyUnavailable,
} from './auth-abuse-budget.service';
import { AuthCeremonyStore, type CeremonyRow } from './auth-ceremony.store';
import {
  CEREMONY_CONFIG,
  requireCeremonyConfig,
} from './ceremony-config.provider';
import { keyedHash } from './ceremony-hash.helper';
import type {
  CeremonyConfigResult,
  CeremonyPurpose,
} from './ceremony-lifetimes.config';
import {
  IDENTITY_PROVIDER_ADAPTER,
  type IdentityProviderAdapter,
} from './identity-provider.adapter';
import type { CeremonyRequestContext } from './recovery.service';
import { setRecoveryPassword } from './recovery-provider-timeout.helper';
import {
  ceremonyRefused,
  replayRecoveryClaim,
  LINK_COMPLETED,
  type LinkCompletion,
} from './recovery-completion-outcomes.helper';
export {
  ceremonyRefused,
  LINK_COMPLETED,
  type LinkCompletion,
} from './recovery-completion-outcomes.helper';

/**
 * FR-003 / FR-015 completion half. Order: exact-intent replay → bounded
 * attempt → CAS claim → provider → one transaction that settles the artifact,
 * revokes every BFF session and writes the audit fact. A provider policy
 * rejection releases the claim (attempts stay spent); an ambiguous provider
 * answer leaves the artifact `indeterminate`, replayable only by the same
 * intent, so a lost response never needs a second link and never transfers
 * the account to another holder.
 */
@Injectable()
export class RecoveryCompletionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly budgets: AuthAbuseBudgetService,
    private readonly store: AuthCeremonyStore,
    @Inject(CEREMONY_CONFIG)
    private readonly configResult: CeremonyConfigResult,
    @Inject(IDENTITY_PROVIDER_ADAPTER)
    private readonly provider: IdentityProviderAdapter,
  ) {}

  async complete(
    purpose: CeremonyPurpose,
    input: LinkCompletion,
    ctx: CeremonyRequestContext,
  ): Promise<typeof LINK_COMPLETED> {
    const config = requireCeremonyConfig(this.configResult);
    const tokenHash = keyedHash(
      config.hashKey,
      `ceremony:${purpose}`,
      input.token,
    );
    // FR-013: verifications per artifact per window, plus the coarse source ceiling.
    const w = config.verificationWindowSeconds;
    const allowed = await this.budgets.charge(config, [
      {
        scope: `${purpose}:verify-token`,
        subject: tokenHash,
        limit: config.verificationLimit,
        windowSeconds: w,
      },
      {
        scope: `${purpose}:verify-source`,
        subject: ctx.source,
        limit: config.sourceLimit,
        windowSeconds: w,
      },
    ]);
    if (!allowed) throw ceremonyBudgetExhausted();

    const existing = await this.store.find(tokenHash, purpose);
    if (
      existing?.claim_intent_id &&
      !(existing.outcome === 'pending' && existing.lease_expired)
    )
      return replayRecoveryClaim(
        this.store,
        existing,
        input,
        (row, startedAt) => this.applyProvider(row, input, startedAt),
      );

    const reservationStartedAt = performance.now();
    const row = await this.store.attempt({
      tokenHash,
      purpose,
      origin: ctx.origin,
      attemptLimit: config.claimAttempts,
      intentId: input.intent_id,
    });
    if (!row) throw ceremonyRefused();
    return this.applyProvider(row, input, reservationStartedAt);
  }

  private async applyProvider(
    row: CeremonyRow,
    input: LinkCompletion,
    reservationStartedAt: number,
  ): Promise<typeof LINK_COMPLETED> {
    const outcome = await setRecoveryPassword(
      this.provider,
      row.subject_user_id,
      input.new_password,
      reservationStartedAt,
    );
    if (outcome.kind === 'rejected') {
      if (
        (await this.store.release(
          row.id,
          input.intent_id,
          row.attempt_count,
        )) === 'SUPERSEDED'
      )
        throw ceremonyRefused();
      await this.store.event({
        ceremonyId: row.id,
        subjectUserId: row.subject_user_id,
        kind: 'link.policy_rejected',
      });
      throw new DomainException(
        ErrorCode.AUTH_CEREMONY_REFUSED,
        'The new password does not meet the password policy.',
      );
    }
    if (outcome.kind === 'unavailable') {
      await this.store.settle(
        row.id,
        input.intent_id,
        'indeterminate',
        this.prisma,
        row.attempt_count,
      );
      throw ceremonyUnavailable();
    }
    await this.prisma.$transaction(async (tx) => {
      if (
        !(await this.store.settle(
          row.id,
          input.intent_id,
          'completed',
          tx,
          row.attempt_count,
        ))
      ) {
        throw ceremonyRefused();
      }
      await tx.$queryRaw(
        Prisma.sql`SELECT public.bff_revoke_all(${row.subject_user_id}::uuid) AS epoch`,
      );
      await this.store.event(
        {
          ceremonyId: row.id,
          subjectUserId: row.subject_user_id,
          kind: 'link.completed',
        },
        tx,
      );
    });
    const revoked = await this.provider.revokeAllSessions(row.subject_user_id);
    if (revoked.kind !== 'ok') {
      await this.store.event({
        ceremonyId: row.id,
        subjectUserId: row.subject_user_id,
        kind: 'link.provider_revocation_pending',
      });
    }
    return LINK_COMPLETED;
  }
}
