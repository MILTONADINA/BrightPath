/**
 * Accessibility preferences of the signed-in person.
 *
 * Lives outside the analytics folder on purpose: the shared shell mounts the
 * accessibility hook on every page, and that hook must not pull in the
 * analytics barrel (feature-40 FR-019).
 */
import { backendApi } from './backendApi';

export interface AccessibilityPreferences {
  id?: string;
  high_contrast: boolean;
  reduce_motion: boolean;
  large_text: boolean;
  screen_reader_optimized: boolean;
}

export async function fetchAccessibilityPreferences(): Promise<AccessibilityPreferences> {
  const { data } = await backendApi.get<AccessibilityPreferences>('/users/accessibility');
  return data;
}

export async function upsertAccessibilityPreferences(
  prefs: Partial<AccessibilityPreferences>
): Promise<AccessibilityPreferences> {
  const { data } = await backendApi.post<AccessibilityPreferences>('/users/accessibility', prefs);
  return data;
}
