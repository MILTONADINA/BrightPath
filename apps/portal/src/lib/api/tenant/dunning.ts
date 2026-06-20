/**
 * Tenant API — Dunning (automatic payment-reminder) settings.
 *
 * Backed by GET/PUT /organization/dunning-settings on the NestJS backend. The
 * tenant is derived from the JWT server-side; it is never sent in the body.
 */

import { backendApi } from '../backendApi';

export interface DunningSettings {
  enabled: boolean;
  firstReminderDays: number;
  secondReminderDays: number;
  finalNoticeDays: number;
  autoSuspendDays: number;
  emailEnabled: boolean;
  smsEnabled: boolean;
  inAppEnabled: boolean;
}

/** Read the caller tenant's dunning settings. */
export async function fetchDunningSettings(): Promise<DunningSettings> {
  const { data } = await backendApi.get<DunningSettings>(
    '/organization/dunning-settings'
  );
  return data;
}

/** Persist the caller tenant's dunning settings. */
export async function saveDunningSettings(
  settings: DunningSettings
): Promise<DunningSettings> {
  const { data } = await backendApi.put<DunningSettings>(
    '/organization/dunning-settings',
    settings
  );
  return data;
}
