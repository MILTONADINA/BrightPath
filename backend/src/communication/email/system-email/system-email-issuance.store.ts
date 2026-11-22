import { timingSafeEqual } from 'node:crypto';
import { Logger } from '@nestjs/common';
import {
  assertSystemEmailBudget,
  assertSystemEmailReservation,
  isIssuanceDuplicate,
  SYSTEM_EMAIL_CLASS,
  SYSTEM_EMAIL_PURPOSES,
  type SystemEmailBudgetCharge,
  type SystemEmailDatabase,
  type SystemEmailEffect,
  type SystemEmailOutcome,
  type SystemEmailPurpose,
  type SystemEmailReservation,
  type SystemEmailTransaction,
} from './system-email-issuance.types';
import {
  SystemEmailBudgetExceededError,
  systemEmailWindowStart,
} from './system-email-budget.helper';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Durable store. Source authorization and initiation stay outside; the budget
 * charge itself is durable and atomic here, inside the reservation transaction.
 */
export class SystemEmailIssuanceStore {
  private readonly logger = new Logger(SystemEmailIssuanceStore.name);

  constructor(
    private readonly db: SystemEmailDatabase,
    /** Injectable so a window boundary is exercised, not waited for. */
    private readonly now: () => Date = () => new Date(),
  ) {}

  /**
   * One new issuance, one effect, one audit row and one budget unit — or none
   * of them. An exact retry re-reads the retained issuance and its effect
   * without charging: the charge sits after the issuance insert, so only the
   * worker that created the issuance can reach it.
   */
  async reserve(request: SystemEmailReservation): Promise<SystemEmailEffect> {
    const { purpose, sourceId, generation, fingerprint } = request;
    assertSystemEmailReservation(purpose, sourceId, generation, fingerprint);
    assertSystemEmailBudget(request.budget);
    try {
      return await this.db.$transaction(async (tx) => {
        const issuance = await tx.system_email_issuances.create({
          data: {
            scope_class: SYSTEM_EMAIL_CLASS,
            purpose,
            source_id: sourceId,
            generation,
            fingerprint,
          },
        });
        await this.charge(tx, purpose, request.budget);
        const effect = await tx.system_email_effects.create({
          data: {
            scope_class: SYSTEM_EMAIL_CLASS,
            purpose,
            issuance_id: issuance.id,
            state: 'RESERVED',
          },
        });
        await this.audit(tx, effect, 'RESERVED');
        return effect;
      });
    } catch (error) {
      if (!isIssuanceDuplicate(error)) throw error;
      // A failed PostgreSQL transaction must finish before the duplicate is read.
      return this.db.$transaction(async (tx) => {
        const issuance = await tx.system_email_issuances.findUnique({
          where: {
            purpose_source_id_generation: {
              purpose,
              source_id: sourceId,
              generation,
            },
          },
        });
        if (!issuance || issuance.scope_class !== SYSTEM_EMAIL_CLASS)
          throw error;
        if (
          !timingSafeEqual(
            Buffer.from(issuance.fingerprint),
            Buffer.from(fingerprint),
          )
        ) {
          throw new Error('SYSTEM_EMAIL_FINGERPRINT_MISMATCH');
        }
        const effect = await tx.system_email_effects.findFirst({
          where: {
            scope_class: SYSTEM_EMAIL_CLASS,
            purpose,
            issuance_id: issuance.id,
          },
        });
        if (!effect) throw error;
        return effect;
      });
    }
  }

  async casToIndeterminate(effectId: string): Promise<boolean> {
    return this.db.$transaction(async (tx) => {
      const now = new Date();
      const result = await tx.system_email_effects.updateMany({
        where: {
          id: effectId,
          scope_class: SYSTEM_EMAIL_CLASS,
          state: 'RESERVED',
        },
        data: { state: 'INDETERMINATE', initiated_at: now, updated_at: now },
      });
      if (result.count !== 1) return false;
      await this.audit(tx, await this.effect(tx, effectId), 'INITIATED');
      return true;
    });
  }

  async recordProviderReference(
    effectId: string,
    reference: string,
  ): Promise<void> {
    if (!reference || reference.length > 512)
      throw new Error('SYSTEM_EMAIL_INVALID_REFERENCE');
    await this.db.$transaction(async (tx) => {
      const effect = await this.effect(tx, effectId);
      if (effect.state === 'RESERVED')
        throw new Error('SYSTEM_EMAIL_NOT_INITIATED');
      if (effect.provider_reference === reference) return;
      if (effect.provider_reference !== null)
        throw new Error('SYSTEM_EMAIL_REFERENCE_MISMATCH');
      const result = await tx.system_email_effects.updateMany({
        where: {
          id: effectId,
          scope_class: SYSTEM_EMAIL_CLASS,
          provider_reference: null,
          state: { not: 'RESERVED' },
        },
        data: { provider_reference: reference, updated_at: new Date() },
      });
      if (result.count !== 1)
        throw new Error('SYSTEM_EMAIL_CONCURRENT_TRANSITION');
      // A provider response alone never changes state to ACCEPTED or CONFIRMED.
      await this.audit(
        tx,
        await this.effect(tx, effectId),
        'PROVIDER_REFERENCE',
      );
    });
  }

  /** Only a future authenticated status reconciler may supply these outcomes. */
  async recordOutcome(
    effectId: string,
    outcome: SystemEmailOutcome,
  ): Promise<void> {
    if (!['ACCEPTED', 'CONFIRMED', 'FAILED'].includes(outcome))
      throw new Error('SYSTEM_EMAIL_INVALID_OUTCOME');
    await this.db.$transaction(async (tx) => {
      const effect = await this.effect(tx, effectId);
      if (effect.state === outcome) return;
      if (
        effect.state !== 'INDETERMINATE' &&
        !(effect.state === 'ACCEPTED' && outcome !== 'ACCEPTED')
      ) {
        throw new Error('SYSTEM_EMAIL_INVALID_TRANSITION');
      }
      const now = new Date();
      const result = await tx.system_email_effects.updateMany({
        where: {
          id: effectId,
          scope_class: SYSTEM_EMAIL_CLASS,
          state: effect.state,
        },
        data: { state: outcome, reconciled_at: now, updated_at: now },
      });
      if (result.count !== 1)
        throw new Error('SYSTEM_EMAIL_CONCURRENT_TRANSITION');
      await this.audit(tx, { ...effect, state: outcome }, 'OUTCOME');
    });
  }

  /**
   * Redacted denial fact for the initiating boundary.
   *
   * Slice-A's `system_email_audit` only accepts RESERVED/INITIATED/
   * PROVIDER_REFERENCE/OUTCOME and every row needs an existing effect (FK), so
   * a denial before reservation has no durable row it could truthfully occupy;
   * inventing an effect for it would consume the issuance's one reservation.
   * The store therefore records the operational fact with the purpose only:
   * never a mailbox, URL, subject, code or provider text.
   */
  auditDenied(purpose: SystemEmailPurpose, effectId?: string): Promise<void> {
    const named = SYSTEM_EMAIL_PURPOSES.includes(purpose)
      ? purpose
      : 'UNKNOWN_PURPOSE';
    const effect = effectId && UUID.test(effectId) ? ` effect=${effectId}` : '';
    this.logger.warn(
      `System email denied; nothing was initiated (purpose=${named}${effect})`,
    );
    return Promise.resolve();
  }

  /**
   * The one atomic charge: insert the window's first unit or bump the row only
   * while it is below the ceiling. The predicate lives in the statement, so two
   * workers inside their own transactions cannot both pass the same last unit.
   */
  private async charge(
    tx: SystemEmailTransaction,
    purpose: SystemEmailPurpose,
    budget: SystemEmailBudgetCharge,
  ): Promise<void> {
    const windowStart = systemEmailWindowStart(
      this.now(),
      budget.windowSeconds,
    );
    const rows = await tx.$queryRaw<Array<{ charged: number }>>`
      INSERT INTO public.system_email_budgets AS budget
        (scope_class, purpose, recipient_key, window_start, charged)
      VALUES (${SYSTEM_EMAIL_CLASS}, ${purpose as string}::public.system_email_purpose, ${budget.recipientKey}, ${windowStart}, 1)
      ON CONFLICT (purpose, recipient_key, window_start)
      DO UPDATE SET charged = budget.charged + 1, updated_at = now()
      WHERE budget.charged < ${budget.ceiling}
      RETURNING charged
    `;
    if (rows.length !== 1) throw new SystemEmailBudgetExceededError();
  }

  private async effect(
    tx: SystemEmailTransaction,
    id: string,
  ): Promise<SystemEmailEffect> {
    const effect = await tx.system_email_effects.findFirst({
      where: { id, scope_class: SYSTEM_EMAIL_CLASS },
    });
    if (!effect) throw new Error('SYSTEM_EMAIL_EFFECT_NOT_FOUND');
    return effect;
  }

  private async audit(
    tx: SystemEmailTransaction,
    effect: SystemEmailEffect,
    event: 'RESERVED' | 'INITIATED' | 'PROVIDER_REFERENCE' | 'OUTCOME',
  ): Promise<void> {
    await tx.system_email_audit.create({
      data: {
        scope_class: SYSTEM_EMAIL_CLASS,
        purpose: effect.purpose,
        issuance_id: effect.issuance_id,
        effect_id: effect.id,
        state: effect.state,
        event,
        service_principal: 'system-email-store',
        catalogue_version: 'ESE-slice-A-v1',
      },
    });
  }
}
