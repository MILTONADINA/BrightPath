/**
 * Feature 40: adapters that connect the shared UX components to the NestJS
 * backend through `backendApi` only (CLAUDE.md rule 3; no Supabase call).
 *
 * The operation paths are supplied by the owning feature: feature 40 adds no
 * business endpoint. Each high-impact operation exposes its own read-only
 * preview projection and its own mutation; the committer posts
 * `{ ...extraBody, intent_id, confirmed_effect_digest }` with the
 * `Idempotency-Key` header bound to the same intent.
 */
import { backendApi } from '@/lib/api/backendApi';
import type { UxConfirmedCommitBody, UxEffectPreview, UxReconcileResult } from '@/lib/ux/ux-effect-confirmation';
import type { UxEffectCommitter } from './useEffectConfirmation';

/** Request options forwarded to the shared transport (e.g. timeout). */
export type UxRequestConfig = Record<string, unknown>;

type GetConfig = Parameters<typeof backendApi.get>[1];
type PostConfig = Parameters<typeof backendApi.post>[2];

/** The shared transport already unwraps the `{ success, data }` envelope. */
function unwrap<T>(data: unknown): T {
  return data as T;
}

/** Load the preview projection for one high-impact operation. */
export async function fetchEffectPreview(previewPath: string, requestConfig: UxRequestConfig = {}): Promise<UxEffectPreview> {
  const response = await backendApi.get(previewPath, requestConfig as GetConfig);
  return unwrap<UxEffectPreview>(response.data);
}

/** Build the committer the confirmation dialog calls. */
export function createBackendEffectCommitter(
  commitPath: string,
  extraBody: Record<string, unknown> = {},
  requestConfig: UxRequestConfig = {},
): UxEffectCommitter {
  return async (body: UxConfirmedCommitBody, idempotencyKey: string) => {
    const headers = { ...((requestConfig.headers as Record<string, string> | undefined) ?? {}), 'Idempotency-Key': idempotencyKey };
    const response = await backendApi.post(commitPath, { ...extraBody, ...body }, { ...requestConfig, headers } as PostConfig);
    return unwrap<unknown>(response.data);
  };
}

/**
 * Build a reconcile ("check status") function for an unknown outcome. The
 * owning feature maps its status projection to the three UX results; anything
 * it cannot map stays STILL_UNKNOWN (never assumed applied or not applied).
 */
export function createBackendStatusChecker(
  statusPath: (reference: string) => string,
  mapStatus: (projection: unknown) => UxReconcileResult | null,
  requestConfig: UxRequestConfig = {},
): (reference: string) => Promise<UxReconcileResult> {
  return async (reference: string) => {
    const response = await backendApi.get(statusPath(reference), requestConfig as GetConfig);
    return mapStatus(unwrap<unknown>(response.data)) ?? 'STILL_UNKNOWN';
  };
}
