import { AdmissionNotice } from './admissions-notice-composer.helper';

/**
 * Injection token for the notification channels the admissions outbox relay
 * delivers through (FR-004 notification failure, FR-021 external work). The only
 * binding is the disabled channel below: no provider (SMS, WhatsApp, push, email)
 * is wired and no provider key is read. A reviewed sandbox or provider adapter
 * replaces it only through its own approved adapter row.
 */
export const ADMISSIONS_NOTIFICATION_CHANNELS = Symbol(
  'ADMISSIONS_NOTIFICATION_CHANNELS',
);

/** Truthful per-attempt outcome of one channel. */
export type AdmissionsChannelOutcome = 'DELIVERED' | 'FAILED' | 'INDETERMINATE';

export interface AdmissionsChannelResult {
  outcome: AdmissionsChannelOutcome;
  /** A closed, non-identifying code; never provider text or contact data. */
  failure_code: string | null;
}

/**
 * What a channel receives. The recipient is named only by the aggregate it is
 * about; resolving a contact is the adapter's own reviewed concern (applicant
 * identity belongs to feature 05). `delivery_key` is stable across retries so a
 * provider can de-duplicate a resend.
 */
export interface AdmissionsNoticeDelivery {
  tenant_id: string;
  organization_id: string;
  delivery_key: string;
  attempt_no: number;
  subject: { aggregate_type: string; aggregate_id: string };
  notice: AdmissionNotice;
}

export interface AdmissionsNotificationChannelAdapter {
  /** Short, stable channel name stored with each attempt (max 30 chars). */
  readonly channel: string;
  deliver(delivery: AdmissionsNoticeDelivery): Promise<AdmissionsChannelResult>;
}

/**
 * The only binding: a channel that is switched off. Every attempt is recorded
 * truthfully as FAILED with CHANNEL_DISABLED, so a decision is never reported as
 * notified when it was not, and nothing leaves the platform.
 */
export class DisabledAdmissionsNotificationChannel implements AdmissionsNotificationChannelAdapter {
  readonly channel = 'DISABLED';

  deliver(): Promise<AdmissionsChannelResult> {
    return Promise.resolve({
      outcome: 'FAILED',
      failure_code: 'CHANNEL_DISABLED',
    });
  }
}
