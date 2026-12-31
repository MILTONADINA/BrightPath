/**
 * J172 capture settings client: GET and PUT /staff/capture-settings, admitted
 * only by the named grant employment.capture.configure.
 */
import { backendApi } from '@/lib/api/backendApi';

export interface CaptureSetting {
  channel: string;
  enabled: boolean;
  changeable: boolean;
  requires: string | null;
  updated_at: string | null;
}

export interface CaptureSettings {
  organization_id: string;
  channels: CaptureSetting[];
}

const base = (organizationId: string) => `/staff/capture-settings/${encodeURIComponent(organizationId)}`;

export async function getCaptureSettings(organizationId: string): Promise<CaptureSettings> {
  const { data } = await backendApi.get<CaptureSettings>(base(organizationId));
  // A body without the list is a failed read, never "no channels".
  if (!Array.isArray(data?.channels)) throw new Error('Unreadable capture settings');
  return data;
}

export async function changeCaptureSetting(organizationId: string, setting: CaptureSetting, enabled: boolean): Promise<void> {
  await backendApi.put(`${base(organizationId)}/${encodeURIComponent(setting.channel)}`, {
    enabled,
    expected_updated_at: setting.updated_at,
  });
}
