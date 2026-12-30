import type { InternalAxiosRequestConfig } from 'axios';
import { BFF_CSRF_HEADER, type AuthenticatedApiClientError } from './client-types';

export const SAFE_METHODS = new Set(['get', 'head']);

export function defaultRequestId(): string {
  return typeof globalThis.crypto !== 'undefined' &&
    'randomUUID' in globalThis.crypto
    ? globalThis.crypto.randomUUID()
    : `req-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function defaultSleep(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function isMfaRequired(error: AuthenticatedApiClientError): boolean {
  if (error.response?.status !== 403 || !isRecord(error.response.data)) {
    return false;
  }

  const responseData = error.response.data;
  return (
    responseData.code === 'MFA_REQUIRED' ||
    (isRecord(responseData.data) && responseData.data.code === 'MFA_REQUIRED')
  );
}

function headerOf(
  config: InternalAxiosRequestConfig,
  name: string,
): unknown {
  const headers = config.headers as
    | (Record<string, unknown> & { get?: (name: string) => unknown })
    | undefined;
  return typeof headers?.get === 'function' ? headers.get(name) : headers?.[name];
}

/**
 * ADR-005 / feature 42 FR-008: the BFF refuses a missing or stale CSRF proof
 * before any effect with a generic 403 whose code is the unregistered status
 * fallback FORBIDDEN (bff-http-policy.helper.ts deny(); side-state-code
 * fallback). Returns the proof this request sent when the refusal can be a
 * stale proof: an unsafe cookie request, not yet re-derived, answered 403
 * FORBIDDEN. A structured 403 (MFA_REQUIRED, a domain authority code) is
 * never one.
 */
export function staleCsrfCandidate(error: AuthenticatedApiClientError): string | null {
  const config = error.config;
  if (!config || error.response?.status !== 403) return null;
  if (config.__csrfRederived || config.skipAuthentication) return null;
  if (SAFE_METHODS.has((config.method ?? 'get').toLowerCase())) return null;
  const data = error.response.data;
  const code = isRecord(data)
    ? isRecord(data.error)
      ? data.error.code
      : data.code
    : undefined;
  if (code !== 'FORBIDDEN') return null;
  const sent = headerOf(config, BFF_CSRF_HEADER);
  return typeof sent === 'string' && sent !== '' ? sent : null;
}

export function isNetworkError(error: AuthenticatedApiClientError): boolean {
  return error.code === 'ERR_NETWORK' || !error.response;
}
