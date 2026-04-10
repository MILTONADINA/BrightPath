/**
 * Tests for lib/api-client.ts
 *
 * Mocks global fetch, verifies timeout, retry, and HTTP method behaviour.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

// Mock the config module to provide predictable timeouts / retry settings
vi.mock('@/lib/config', () => ({
  getConfig: () => ({
    api: {
      timeout: 5000,
      retryAttempts: 2,
      retryDelay: 100,
    },
  }),
}));

import { apiClient, TimeoutError } from '@/lib/api-client';

const mockFetch = vi.fn();
globalThis.fetch = mockFetch;

function makeOkResponse(body: unknown = {}, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('api-client', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('TimeoutError', () => {
    it('has name TimeoutError', () => {
      const err = new TimeoutError('Request timeout after 5000ms');
      expect(err.name).toBe('TimeoutError');
      expect(err.message).toContain('5000ms');
      expect(err instanceof Error).toBe(true);
    });
  });

  describe('apiClient.get', () => {
    it('issues GET request to provided URL', async () => {
      mockFetch.mockResolvedValue(makeOkResponse({ ok: true }));
      const promise = apiClient.get('https://example.com/data');
      vi.runAllTimers();
      const res = await promise;
      expect(res.ok).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith(
        'https://example.com/data',
        expect.objectContaining({ method: 'GET' })
      );
    });
  });

  describe('apiClient.post', () => {
    it('issues POST request with JSON body', async () => {
      mockFetch.mockResolvedValue(makeOkResponse({ created: true }));
      const promise = apiClient.post('https://example.com/items', { name: 'test' });
      vi.runAllTimers();
      await promise;
      const [url, options] = mockFetch.mock.calls[0];
      expect(url).toBe('https://example.com/items');
      expect(options.method).toBe('POST');
      expect(options.body).toBe(JSON.stringify({ name: 'test' }));
      expect(options.headers['Content-Type']).toBe('application/json');
    });
  });

  describe('apiClient.put', () => {
    it('issues PUT request', async () => {
      mockFetch.mockResolvedValue(makeOkResponse());
      const promise = apiClient.put('https://example.com/items/1', { name: 'updated' });
      vi.runAllTimers();
      await promise;
      expect(mockFetch).toHaveBeenCalledWith(
        'https://example.com/items/1',
        expect.objectContaining({ method: 'PUT' })
      );
    });
  });

  describe('apiClient.patch', () => {
    it('issues PATCH request', async () => {
      mockFetch.mockResolvedValue(makeOkResponse());
      const promise = apiClient.patch('https://example.com/items/1', { name: 'patched' });
      vi.runAllTimers();
      await promise;
      expect(mockFetch).toHaveBeenCalledWith(
        'https://example.com/items/1',
        expect.objectContaining({ method: 'PATCH' })
      );
    });
  });

  describe('apiClient.delete', () => {
    it('issues DELETE request', async () => {
      mockFetch.mockResolvedValue(makeOkResponse());
      const promise = apiClient.delete('https://example.com/items/1');
      vi.runAllTimers();
      await promise;
      expect(mockFetch).toHaveBeenCalledWith(
        'https://example.com/items/1',
        expect.objectContaining({ method: 'DELETE' })
      );
    });
  });

  describe('retry behaviour', () => {
    it('does not retry on 4xx errors', async () => {
      mockFetch.mockResolvedValue(
        new Response('Not Found', { status: 404 })
      );
      const promise = apiClient.get('https://example.com/missing');
      vi.runAllTimers();
      await promise;
      // Only called once — 4xx should not be retried
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });
  });
});
