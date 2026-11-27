import type {
  TertiaryNoticeAudience,
  TertiaryNoticeChannel,
} from '../common/graph-tertiary-attendance-decisions-policy-helper';

/**
 * FR-003 provider boundary for tertiary advisory-notice dispatch (feature 86).
 *
 * An adapter sends ONE already-revalidated delivery on ONE channel. It receives
 * only the authorised recipient reference and the minimum notification content
 * (wording key + locale); never an attendance percentage, eligibility state or
 * learner record. NO adapter is registered in this release: provider, account,
 * quiet-hours and cost decisions are open, so every admitted delivery is
 * DENIED with `channel_adapter_missing`. Sandbox adapters may be registered
 * only in tests; no live key is read anywhere.
 */
export interface NoticeDispatchInput {
  /** Delivery row id; adapters use it as the provider idempotency key. */
  deliveryId: string;
  tenantId: string;
  organizationId: string;
  noticeId: string;
  audience: TertiaryNoticeAudience;
  channel: TertiaryNoticeChannel;
  recipientRef: string | null;
  wordingKey: string;
  locale: string;
}

export interface NoticeDispatchAdapter {
  readonly channel: TertiaryNoticeChannel;
  send(input: NoticeDispatchInput): Promise<{ accepted: boolean }>;
}

/** Nest injection token for the registered dispatch adapters (empty by default). */
export const NOTICE_DISPATCH_ADAPTERS = Symbol('NOTICE_DISPATCH_ADAPTERS');
