/**
 * PREFLIGHT G4.5 (API_DESIGN_SPEC section 3, API-FILE-001): "clients MUST NOT
 * ... choose a different bucket/path, query storage metadata, or call Supabase
 * business tables". The portal's assignment upload, with the real API client:
 * only the network is faked.
 *
 * Not covered: the legacy multipart helpers (documents, course materials), whose
 * screens are not in the V1 release build and whose routes the server refuses.
 */
import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { uploadFileToStorage } from '@/lib/api/assignments/assignment-file-reserve';
import { backendApi } from '@/lib/api/backend-api-client';
import { clearCsrfProof, setCsrfProof } from '@/lib/web-session/csrf-proof';

const SCHOOL = '11111111-1111-4111-8111-111111111111';
const CAPABILITY = 'https://storage.invalid/one-purpose?token=synthetic';
const originalAdapter = backendApi.defaults.adapter as AxiosAdapter;

let api: Array<{ method: string; url: string; body: Record<string, unknown> }> = [];
const transfers: Array<{ url: string; method?: string }> = [];

const network: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
  api.push({
    method: config.method ?? '',
    url: config.url ?? '',
    body: JSON.parse(String(config.data ?? '{}')) as Record<string, unknown>,
  });
  const data =
    config.url === '/files/reservations'
      ? { reservationId: 'reservation-1', uploadUrl: CAPABILITY, expiresAt: '2099-01-01T00:00:00Z' }
      : config.url === '/files/reservations/reservation-1/confirm'
        ? { id: 'file-1' }
        : null;
  if (!data) throw new AxiosError('unexpected request', 'ERR_BAD_REQUEST', config);
  return {
    status: 200,
    statusText: 'OK',
    headers: { 'content-type': 'application/json' },
    data: { success: true, data },
    config,
  };
};

beforeEach(() => {
  api = [];
  transfers.length = 0;
  backendApi.defaults.adapter = network;
  setCsrfProof('c'.repeat(43));
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      transfers.push({ url: String(url), method: init?.method });
      return new Response(null, { status: 200 });
    }),
  );
});

afterEach(() => {
  backendApi.defaults.adapter = originalAdapter;
  clearCsrfProof();
  vi.unstubAllGlobals();
});

describe('G4.5 the portal upload names no storage address', () => {
  it('G4.5 API-FILE-001 an assignment upload reserves, sends the bytes only to the issued address, and confirms by reservation id', async () => {
    const file = new File(['%PDF-1.7 synthetic'], 'report.pdf', { type: 'application/pdf' });

    await expect(uploadFileToStorage(file, 'submission', 'entity-1', SCHOOL)).resolves.toEqual({
      id: 'file-1',
      url: '',
      fileName: 'report.pdf',
      fileSize: file.size,
    });

    expect(api.map((request) => `${request.method} ${request.url}`)).toEqual([
      'post /files/reservations',
      'post /files/reservations/reservation-1/confirm',
    ]);
    // Metadata only: no bucket, no path, no object key.
    expect(Object.keys(api[0].body).sort()).toEqual([
      'category',
      'file_name',
      'intent_id',
      'mime_type',
      'organization_id',
      'size_bytes',
    ]);
    expect(Object.keys(api[1].body).sort()).toEqual(['intent_id', 'organization_id']);
    expect(transfers).toEqual([{ url: CAPABILITY, method: 'PUT' }]);
  });
});
