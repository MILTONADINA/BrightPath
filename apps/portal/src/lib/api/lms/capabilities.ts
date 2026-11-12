/**
 * LMS capabilities (feature 66, FR-001 / US-66.1).
 *
 * GET /lms/capabilities answers which LMS operations the caller's tenant release
 * profile enables. Each capability is separate: holding `materials` never implies
 * `assessment`, `analytics` or any other. The list is read-only and is never
 * inferred from the institution type. The server still enforces every operation;
 * this projection only decides what the portal shows.
 */
import { backendApi } from '../backendApi';

/** Mirrors LMS_CAPABILITIES in backend/src/common/capabilities/lms-content.capabilities.ts. */
export const LMS_CAPABILITY_NAMES = [
  'materials',
  'assessment',
  'discussion',
  'analytics',
  'provider',
  'offline',
] as const;

export type LmsCapabilityName = (typeof LMS_CAPABILITY_NAMES)[number];

export interface LmsCapabilitiesResponse {
  capabilities: LmsCapabilityName[];
}

/** The single registered disabled-operation code; clients discriminate by code, never by status. */
export const RELEASE_OPERATION_DISABLED = 'RELEASE.OPERATION.DISABLED';

const isCapabilityName = (value: unknown): value is LmsCapabilityName =>
  typeof value === 'string' &&
  (LMS_CAPABILITY_NAMES as readonly string[]).includes(value);

/** Enabled capabilities; an unknown name from the server enables nothing. */
export async function fetchLmsCapabilities(): Promise<LmsCapabilityName[]> {
  const { data } = await backendApi.get<LmsCapabilitiesResponse>('/lms/capabilities');
  const list: unknown[] = Array.isArray(data?.capabilities) ? data.capabilities : [];
  return list.filter(isCapabilityName);
}

/** The shared error envelope's code ({ error: { code } }, or a bare { code }), if any. */
export function lmsErrorCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null) return null;
  const data = (error as { response?: { data?: unknown } }).response?.data;
  if (typeof data !== 'object' || data === null) return null;
  const envelope = (data as { error?: unknown }).error;
  const code =
    typeof envelope === 'object' && envelope !== null
      ? (envelope as { code?: unknown }).code
      : (data as { code?: unknown }).code;
  return typeof code === 'string' ? code : null;
}

/** True only for the registered disabled-operation code. */
export function isLmsOperationDisabled(error: unknown): boolean {
  return lmsErrorCode(error) === RELEASE_OPERATION_DISABLED;
}
