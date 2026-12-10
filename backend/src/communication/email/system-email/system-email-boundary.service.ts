import type { EmailOptions, EmailResult } from '../email.service';
import { EMAIL_EFFECT_ERRORS } from '../email-effect-delivery.helper';
import { SystemEmailBudgetExceededError } from './system-email-budget.helper';
import { systemEmailRecipientKey } from './system-email-budget.helper';
import type { SystemEmailIssuanceStore } from './system-email-issuance.store';
import type { SystemEmailDenialReason } from './system-email-issuance.types';
import { SystemEmailResolverRegistry } from './system-email-resolver.registry';
import { recordDefinitiveSystemEmailFailure } from './system-email-failure.helper';
import type {
  SystemEmailContext,
  SystemEmailPolicy,
} from './system-email-boundary.types';
import {
  assertCompatibleSystemOptions,
  assertSystemContext,
  buildSystemEnvelope,
  systemEmailFingerprint,
} from './system-email-envelope-helper';

export type SystemEmailBoundaryStore = Pick<
  SystemEmailIssuanceStore,
  'reserve' | 'casToIndeterminate' | 'recordProviderReference'
> &
  Partial<Pick<SystemEmailIssuanceStore, 'recordOutcome'>>;

/** No live adapter, funding approval or source authority is enabled by constructing this class. */
export class SystemEmailBoundaryService {
  constructor(
    private readonly store: SystemEmailBoundaryStore,
    private readonly registry: SystemEmailResolverRegistry,
    /** Read on every initiation: absent configuration and the kill switch both deny. */
    private readonly configuration: (context?: SystemEmailContext) =>
      | SystemEmailPolicy
      | undefined
      | Promise<SystemEmailPolicy | undefined> = () => undefined,
    private readonly admitPurpose?: (
      context: SystemEmailContext,
      effectId?: string,
    ) => Promise<void>,
  ) {}

  async send(
    context: SystemEmailContext,
    options?: EmailOptions,
  ): Promise<EmailResult> {
    // Registered refusal before any resolver, reservation, secret or provider read.
    await this.admitPurpose?.(context);
    let effectId: string | undefined;
    let initiationAttempted = false;
    let policy: SystemEmailPolicy | undefined;
    let reason: SystemEmailDenialReason = 'INVALID_CONTEXT';
    let recipientKey: string | undefined;
    try {
      assertSystemContext(context);
      context = Object.freeze({ ...context });
      policy = await this.configuration(context);
      if (!policy) {
        reason = 'CONFIGURATION_ABSENT';
        throw new Error('SYSTEM_EMAIL_CONFIGURATION_ABSENT');
      }
      const resolver = this.registry.get(context.purpose);
      if (!resolver) {
        reason = 'RESOLVER_UNAVAILABLE';
        throw new Error('SYSTEM_EMAIL_RESOLVER_UNAVAILABLE');
      }
      const resolved = await resolver.resolve(context);
      policy = await this.configuration(context);
      if (!resolved || !policy) {
        reason = 'ADMISSION_UNAVAILABLE';
        throw new Error('SYSTEM_EMAIL_ADMISSION_UNAVAILABLE');
      }
      // A non-admitted or expired source is an admission refusal, not a
      // malformed context: the denial reason must be truthful either way.
      if (
        resolved.admitted !== true ||
        !(resolved.expiresAt instanceof Date) ||
        !(resolved.expiresAt.getTime() > Date.now())
      ) {
        reason = 'ADMISSION_UNAVAILABLE';
        throw new Error('SYSTEM_EMAIL_ADMISSION_UNAVAILABLE');
      }
      const envelope = buildSystemEnvelope(context, resolved, policy);
      if (options) assertCompatibleSystemOptions(options, envelope);
      const fingerprint = systemEmailFingerprint(
        context,
        resolved,
        policy,
        envelope,
      );
      // The durable budget key: the recipient is a keyed identifier, never a mailbox.
      recipientKey = systemEmailRecipientKey(
        policy.fingerprintKey,
        envelope.to,
      );
      const effect = await this.store.reserve({
        purpose: context.purpose,
        sourceId: resolved.sourceId,
        generation: resolved.generation,
        fingerprint,
        budget: {
          recipientKey,
          ceiling: policy.issuanceLimits.perPurpose[context.purpose],
          windowSeconds: policy.issuanceLimits.windowSeconds,
        },
      });
      effectId = effect.id;
      if (effect.state !== 'RESERVED') return this.unknown(effectId);
      // Re-resolve the source, current admission, headroom and configuration, not queued authority.
      const current = await resolver.resolve(context);
      const currentPolicy = await this.configuration(context);
      if (!current || !currentPolicy) {
        reason = 'ADMISSION_UNAVAILABLE';
        throw new Error('SYSTEM_EMAIL_ADMISSION_UNAVAILABLE');
      }
      // Anything the retained source states differently now is a recheck
      // mismatch, including an origin, template or admission it lost.
      reason = 'RECHECK_MISMATCH';
      const currentEnvelope = buildSystemEnvelope(
        context,
        current,
        currentPolicy,
      );
      if (
        currentPolicy.provider !== policy.provider ||
        systemEmailFingerprint(
          context,
          current,
          currentPolicy,
          currentEnvelope,
        ) !== fingerprint
      ) {
        reason = 'RECHECK_MISMATCH';
        throw new Error('SYSTEM_EMAIL_RECHECK_MISMATCH');
      }
      await this.admitPurpose?.(context, effectId);
      initiationAttempted = true;
      if (!(await this.store.casToIndeterminate(effectId)))
        return this.unknown(effectId);
      // Only this CAS winner may initiate. Never retry initiation after this point.
      const response = await currentPolicy.provider.initiate(
        currentEnvelope,
        effectId,
      );
      if (
        typeof response !== 'object' ||
        response === null ||
        !('reference' in response) ||
        typeof response.reference !== 'string' ||
        !response.reference.trim() ||
        response.reference.length > 512
      )
        return this.unknown(effectId);
      await this.store.recordProviderReference(effectId, response.reference);
      return {
        success: true,
        messageId: response.reference,
        effectId,
        effectState: 'INDETERMINATE',
      };
    } catch (error) {
      if (initiationAttempted && effectId) {
        const failed = await recordDefinitiveSystemEmailFailure(
          this.store,
          effectId,
          error,
        );
        if (failed) return failed;
      }
      if (initiationAttempted) return this.unknown(effectId);
      if (error instanceof SystemEmailBudgetExceededError)
        reason = 'BUDGET_EXCEEDED';
      // No payload, mailbox or raw exception enters the durable denial event.
      if (policy)
        await policy.auditDenied({
          purpose: context.purpose,
          reason,
          ...(recipientKey ? { recipientKey } : {}),
        });
      return {
        success: false,
        error: EMAIL_EFFECT_ERRORS.denied,
        effectId,
        ...(effectId ? { effectState: 'RESERVED' as const } : {}),
      };
    }
  }

  private unknown(effectId?: string): EmailResult {
    return {
      success: false,
      error: EMAIL_EFFECT_ERRORS.indeterminate,
      effectId,
      effectState: 'INDETERMINATE',
    };
  }
}
