import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';

vi.mock('@/lib/api/backendApi', async () => {
  const { createAuthenticatedApiClient } = await import('@brightpath/shared/api');
  return { backendApi: createAuthenticatedApiClient({
    baseURL: '/api/v1',
    timeout: 30_000,
    cookieSession: {
      getCsrfToken: async () => 'csrf-1',
      refreshSession: async () => false,
    },
  }) };
});
import { backendApi } from '@/lib/api/backendApi';
import { ConsentService } from '@/lib/consents/consentService';

const service = new ConsentService();
const users = ['00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000002'];
let received: InternalAxiosRequestConfig[];
let answer: unknown;
let refusal: number | undefined;

beforeEach(() => {
  received = [];
  answer = [{ user_id: users[0], opted_in: true }, { user_id: users[1], opted_in: false }];
  refusal = undefined;
  backendApi.defaults.adapter = async (config) => {
    received.push(config);
    const response = { config, status: refusal ?? 200, statusText: 'fixture', headers: {}, data: answer };
    if (refusal) throw new AxiosError('Consent lookup refused', 'ERR_BAD_RESPONSE', config, undefined, response);
    return response;
  };
});

describe('J074 generated consent operation through cookie/CSRF transport', () => {
  it('sends the exact batch-check contract without tenant, caller or bearer inputs', async () => {
    expect(await service.bulkCheckConsent(users, 'email')).toEqual(new Map([[users[0], true], [users[1], false]]));
    expect(received).toHaveLength(1);
    const config = received[0];
    expect(config.baseURL).toBe('/api/v1');
    expect(config.url).toBe('/consents/batch-check');
    expect(config.method).toBe('post');
    expect(JSON.parse(config.data)).toEqual({ userIds: users, type: 'email' });
    expect(config.withCredentials).toBe(true);
    expect(config.headers.get('x-bp-csrf')).toBe('csrf-1');
    expect(config.headers.has('Authorization')).toBe(false);
  });

  it('answers an empty selection locally, not an invalid empty backend query', async () => {
    expect(await service.bulkCheckConsent([], 'email')).toEqual(new Map());
    expect(received).toHaveLength(0);
  });

  for (const status of [403, 503]) {
    it(`preserves ${status} refusal or outage instead of manufacturing opt-outs`, async () => {
      refusal = status;
      await expect(service.bulkCheckConsent(users, 'email')).rejects.toMatchObject({ response: { status } });
      expect(received).toHaveLength(1);
    });
  }

  for (const invalid of [
    null, {}, [], [null], [{ user_id: 1, opted_in: true }],
    [{ user_id: users[0], opted_in: 'true' }],
    [{ user_id: 'other-user', opted_in: true }],
    [{ user_id: users[0], opted_in: true }],
    [{ user_id: users[0], opted_in: true }, { user_id: users[0], opted_in: false }],
  ]) {
    it(`rejects incomplete or malformed consent answers ${JSON.stringify(invalid)}`, async () => {
      answer = invalid;
      await expect(service.bulkCheckConsent(users, 'email')).rejects.toThrow('Consent status is not available.');
    });
  }

  it('accepts repeated requested IDs only when their explicit answers agree', async () => {
    answer = [{ user_id: users[0], opted_in: false }, { user_id: users[0], opted_in: false }];
    expect(await service.bulkCheckConsent([users[0], users[0]], 'sms')).toEqual(new Map([[users[0], false]]));
  });

  // Each answer below is complete in size, so only the named check can refuse it.
  it('refuses a record for a user outside the request even when the answer count matches', async () => {
    answer = [{ user_id: users[0], opted_in: true }, { user_id: 'other-school-user', opted_in: true }];
    await expect(service.bulkCheckConsent(users, 'email')).rejects.toThrow('Consent status is not available.');
  });

  it('refuses a non-boolean opt-in inside an otherwise complete answer', async () => {
    answer = [{ user_id: users[0], opted_in: 'true' }, { user_id: users[1], opted_in: false }];
    await expect(service.bulkCheckConsent(users, 'email')).rejects.toThrow('Consent status is not available.');
  });

  it('refuses conflicting answers for one repeated requested ID', async () => {
    answer = [{ user_id: users[0], opted_in: true }, { user_id: users[0], opted_in: false }];
    await expect(service.bulkCheckConsent([users[0], users[0]], 'sms')).rejects.toThrow('Consent status is not available.');
  });
});
