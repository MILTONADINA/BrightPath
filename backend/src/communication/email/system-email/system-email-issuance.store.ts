import { timingSafeEqual } from 'node:crypto';
import {
  assertSystemEmailReservation,
  isIssuanceDuplicate,
  SYSTEM_EMAIL_CLASS,
  type SystemEmailDatabase,
  type SystemEmailEffect,
  type SystemEmailOutcome,
  type SystemEmailPurpose,
  type SystemEmailTransaction,
} from './system-email-issuance.types';

/** Durable store only. Source authorization, budgets and initiation are not enabled. */
export class SystemEmailIssuanceStore {
  constructor(private readonly db: SystemEmailDatabase) {}

  async reserve(
    purpose: SystemEmailPurpose,
    sourceId: string,
    generation: number,
    fingerprint: string,
  ): Promise<SystemEmailEffect> {
    assertSystemEmailReservation(purpose, sourceId, generation, fingerprint);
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
