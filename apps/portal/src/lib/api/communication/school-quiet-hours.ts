/** Feature 09 (J010): the school's quiet-hours drafts and signed versions. */
import { backendApi } from '@/lib/api/backendApi';
import type { SchoolPage } from './school-lifecycle';

export const QUIET_HOURS_CHANNELS = ['sms', 'email', 'push'] as const;
export type QuietHoursChannel = (typeof QUIET_HOURS_CHANNELS)[number];

export interface QuietHoursValues {
  channel: QuietHoursChannel;
  window_kind: 'none' | 'daily';
  start_minute?: number | null;
  end_minute?: number | null;
  timezone: string;
  effective_from: string;
}

export interface QuietHoursVersion extends QuietHoursValues {
  id: string;
  version: number;
  in_force?: boolean;
  reason?: string;
}

const BASE = '/communication/quiet-hours-policies';

export async function fetchQuietHours(
  kind: 'drafts' | 'signed',
  organizationId: string,
  after?: string
) {
  const { data } = await backendApi.get<SchoolPage<QuietHoursVersion>>(
    kind === 'drafts' ? `${BASE}/drafts` : BASE,
    { params: { organization_id: organizationId, cursor: after, limit: 25 } }
  );
  return data;
}

export async function draftQuietHours(
  organizationId: string,
  values: QuietHoursValues & { reason: string },
  intentId: string
) {
  await backendApi.post(
    `${BASE}/drafts`,
    { ...values, organization_id: organizationId, intent_id: intentId },
    { headers: { 'Idempotency-Key': intentId } }
  );
}

export async function signQuietHours(
  organizationId: string,
  draftId: string,
  reason: string,
  intentId: string
) {
  await backendApi.post(
    `${BASE}/drafts/${encodeURIComponent(draftId)}/sign`,
    { organization_id: organizationId, reason, intent_id: intentId },
    { headers: { 'Idempotency-Key': intentId } }
  );
}
