import { withStepUp } from '@/lib/web-session/step-up-broker';
/**
 * Shared helpers for the organization-side feature 36 screens (school create,
 * rename and archive; slug and domain claims). Extends the copy in
 * ../lifecycle-screen-shared.ts with the codes these screens can receive.
 * Every call goes through the backend API; nothing here decides authority.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { backendApi } from '@/lib/backend-api';
import { isOnline, newIntentId, refusalCode, refusalMessage } from '../lifecycle-screen-shared';

const ORGANIZATION_REFUSAL_COPY: Record<string, string> = {
  'SCHOOL.CREATE.PARENT_INVALID':
    'A school can only be added directly under a group of your organization. Choose a group.',
  'SCHOOL.NAME.VERSION_CONFLICT':
    'The school name changed since you opened it. Review the current name and confirm again.',
  'SCHOOL.ARCHIVE.CONFLICT':
    'This school was archived or changed since you opened it. Reload to see its current state.',
  'SCHOOL.ARCHIVE.TOPOLOGY_INVALID':
    'This school cannot be archived from here. Groups and single-school organizations are not archived this way.',
  'TENANT.SLUG.CONFLICT':
    'This address is already reserved or not available. Choose another address.',
  'TENANT.DOMAIN.PROOF_INVALID':
    'The domain could not be verified with the current challenge. Check the DNS record, or rotate the challenge and try again.',
  'TENANT.CLAIM.NOT_FOUND': 'This claim was not found. Reload and start again.',
  'RELEASE.OPERATION.DISABLED': 'This action is not available yet.',
  'RELEASE_AUTHORITY_UNAVAILABLE': 'This action is not available yet.',
};

/** Clients discriminate by code, never by status alone (features/README item 4). */
export function organizationRefusalMessage(error: unknown): string {
  const code = refusalCode(error);
  if (code !== null && code in ORGANIZATION_REFUSAL_COPY) return ORGANIZATION_REFUSAL_COPY[code];
  return refusalMessage(error);
}

/** `details` from the error envelope ({ error: { details } } or { details }). */
export function refusalDetails(error: unknown): Record<string, unknown> | null {
  const data = (error as { response?: { data?: unknown } } | null)?.response?.data;
  if (typeof data !== 'object' || data === null) return null;
  const nested = (data as { error?: unknown }).error;
  const source = typeof nested === 'object' && nested !== null ? nested : data;
  const details = (source as { details?: unknown }).details;
  return typeof details === 'object' && details !== null ? (details as Record<string, unknown>) : null;
}

/** Browser connectivity, kept live. Lifecycle operations are never queued. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(isOnline);
  useEffect(() => {
    const update = () => setOnline(isOnline());
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online;
}

/**
 * One effectful call: the body carries `intent_id` and the same value is the
 * `Idempotency-Key`, so a retry of the same dialog session is one operation.
 */
export async function postLifecycleMutation<T>(
  path: string,
  intentId: string,
  body: Record<string, unknown>,
): Promise<T> {
  const send = () => backendApi.post<T>(
    path,
    { ...body, intent_id: intentId },
    { headers: { 'Idempotency-Key': intentId } },
  );
  const response = await (path.startsWith('/organization/') ? withStepUp('TENANT_LIFECYCLE', send) : send());
  return response.data;
}

/** Same as the server's school-type vocabulary (TENANCY_LIFECYCLE_SCHOOL_TYPES). */
export const SCHOOL_TYPE_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: 'pre_primary', label: 'Pre-primary' },
  { value: 'primary', label: 'Primary' },
  { value: 'secondary', label: 'Secondary' },
  { value: 'tertiary', label: 'Tertiary' },
  { value: 'k12', label: 'K-12' },
];

/** Copy shown on every claim surface (FR-021, FR-024). */
export const CLAIM_GRANTS_NO_ACCESS_COPY =
  'A reserved address or a verified domain is only a name for your organization. It never signs anyone in or gives access to your organization or its schools.';

/**
 * One stable intent per pending action (e.g. "confirm:<claimId>"): a retry
 * after a lost response reuses it; it is dropped once the server answers with
 * success, so the next deliberate action is a new intent.
 */
export function useActionIntents() {
  const intents = useRef<Record<string, string>>({});
  const intentFor = useCallback((action: string) => {
    if (!intents.current[action]) intents.current[action] = newIntentId();
    return intents.current[action];
  }, []);
  const settle = useCallback((action: string) => {
    delete intents.current[action];
  }, []);
  return { intentFor, settle };
}
