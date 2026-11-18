/**
 * Feature 25 row FR-005 (BP-ERROR-CONTRACT-001; SC-001 proxy-HTML case) -
 * success-path classification. Edge Case "Captive portal or proxy returns HTML
 * with 200": never data, never a decoded success; a typed unavailable outcome
 * that keeps its safe details.
 */
import { describe, expect, it } from 'vitest';
import type { AxiosAdapter, AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { createAuthenticatedApiClient } from './client';
import { decodeHttpFailure } from './error-envelope';
import {
  UNEXPECTED_RESPONSE_SHAPE_CODE,
  classifySuccessShape,
  isUnexpectedResponseShapeError,
} from './response-shape-guard';

function adapterReturning(
  status: number,
  data: unknown,
  headers: Record<string, string>,
): AxiosAdapter {
  return async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => ({
    status,
    statusText: 'OK',
    headers,
    config,
    data,
    request: {},
  });
}

function client(expectJsonResponses = true) {
  return createAuthenticatedApiClient({
    baseURL: 'https://api.example.test/api/v1',
    timeout: 1_000,
    getAccessToken: async () => 'token',
    refreshAccessToken: async () => null,
    expectJsonResponses,
    sleep: async () => undefined,
  });
}

const CAPTIVE_HTML =
  '<!DOCTYPE html><html><head><title>Sign in to Wi-Fi</title></head>' +
  '<body><form action="/login">Accept terms</form></body></html>';

async function rejectionOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('expected the request to reject');
}

describe('FR-005 success-path response shape guard', () => {
  it('FR-005: 200 text/html captive portal is a typed nonJson unavailable outcome, never data', async () => {
    const api = client();
    const error = await rejectionOf(
      api.get('/students', {
        adapter: adapterReturning(200, CAPTIVE_HTML, { 'content-type': 'text/html; charset=utf-8' }),
      }),
    );

    expect(isUnexpectedResponseShapeError(error)).toBe(true);
    if (!isUnexpectedResponseShapeError(error)) return;
    expect(error.code).toBe(UNEXPECTED_RESPONSE_SHAPE_CODE);
    expect(error.errorOutcome.kind).toBe('nonJson');
    expect(error.errorOutcome.transition).toBe('unavailable');
    expect(error.errorOutcome.status).toBe(200);
    expect(error.errorOutcome.authorizesIntentDeletion).toBe(false);
    expect(error.errorOutcome.safeSummary).not.toContain('Wi-Fi');
    // Any Axios-failure consumer (portal wrapError) decodes the same outcome.
    expect(decodeHttpFailure(error).kind).toBe('nonJson');
  });

  it('FR-005: 200 empty body is unavailable, not an empty success', async () => {
    const api = client();
    const error = await rejectionOf(
      api.post('/attendance/sessions', { a: 1 }, { adapter: adapterReturning(200, '', {}) }),
    );

    expect(isUnexpectedResponseShapeError(error)).toBe(true);
    if (!isUnexpectedResponseShapeError(error)) return;
    expect(error.errorOutcome.transition).toBe('unavailable');
    expect(error.errorOutcome.kind).toBe('nonJson');
  });

  it('FR-005: truncated JSON labelled application/json is malformed, never decoded as success', async () => {
    const api = client();
    const error = await rejectionOf(
      api.get('/grades', {
        adapter: adapterReturning(200, '{"success":true,"data":[{"id":"g-1","sco', {
          'content-type': 'application/json',
        }),
      }),
    );

    expect(isUnexpectedResponseShapeError(error)).toBe(true);
    if (!isUnexpectedResponseShapeError(error)) return;
    expect(error.errorOutcome.kind).toBe('malformed');
    expect(error.errorOutcome.transition).toBe('unavailable');
  });

  it('FR-005: oversized HTML is classified without parsing', () => {
    const outcome = classifySuccessShape({
      status: 200,
      headers: { 'content-type': 'text/html' },
      data: 'x'.repeat(64 * 1024 + 1),
    });
    expect(outcome?.kind).toBe('oversized');
    expect(outcome?.transition).toBe('unavailable');
  });

  it('FR-005: a blob download opts out (responseType) and still passes', async () => {
    const api = client();
    const pdf = new Blob(['%PDF-1.7'], { type: 'application/pdf' });
    const response = await api.get('/export/grades/pdf', {
      responseType: 'blob',
      adapter: adapterReturning(200, pdf, { 'content-type': 'application/pdf' }),
    });
    expect(response.data).toBe(pdf);
  });

  it('FR-005: a per-request expectJson=false opt-out passes a non-JSON body', async () => {
    const api = client();
    const response = await api.get('/health/plain', {
      expectJson: false,
      adapter: adapterReturning(200, 'ok', { 'content-type': 'text/plain' }),
    });
    expect(response.data).toBe('ok');
  });

  it('FR-005: a per-request expectJson=true opt-in classifies captive HTML when the client default is off', async () => {
    const api = client(false);
    await expect(
      api.get('/students', {
        expectJson: true,
        adapter: adapterReturning(200, CAPTIVE_HTML, { 'content-type': 'text/html' }),
      }),
    ).rejects.toMatchObject({ code: UNEXPECTED_RESPONSE_SHAPE_CODE });
  });

  it('FR-005: a client without expectJsonResponses is unaffected', async () => {
    const api = client(false);
    const response = await api.get('/legacy', {
      adapter: adapterReturning(200, CAPTIVE_HTML, { 'content-type': 'text/html' }),
    });
    expect(response.data).toBe(CAPTIVE_HTML);
  });

  it('FR-005: a real JSON envelope still unwraps, and 204 passes', async () => {
    const api = client();
    const ok = await api.get('/students', {
      adapter: adapterReturning(
        200,
        { success: true, data: [{ id: 's-1' }], meta: { page: 1 } },
        { 'content-type': 'application/json; charset=utf-8' },
      ),
    });
    expect(ok.data).toEqual([{ id: 's-1' }]);

    const empty = await api.delete('/students/s-1', { adapter: adapterReturning(204, '', {}) });
    expect(empty.status).toBe(204);
  });
});
