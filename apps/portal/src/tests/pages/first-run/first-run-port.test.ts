import { describe, expect, it, vi } from 'vitest';
import { createAuthenticatedApiClient } from '@brightpath/shared/api';
import type { AxiosAdapter } from 'axios';
import { firstRunPort, decodeStats, decodeProgress, isFirstRunRefusal, FirstRunUnavailable } from '@/components/dashboard/first-run/first-run-port';
import { backendApi } from '@/lib/api/backendApi';

vi.mock('@/lib/api/backendApi', async () => {
  const { createAuthenticatedApiClient: create } = await import('@brightpath/shared/api');
  return { backendApi: create({ baseURL: '/api/v1', timeout: 1000,
    cookieSession: { getCsrfToken: async () => null, refreshSession: async () => false },
    expectJsonResponses: true }) };
});
const scope = { tenantId: 'school-a-tenant', schoolId: 'school-a', personId: 'person-a' };
const counts = { totalStudents: 0, totalStaff: 0, totalClasses: 0, pendingInvites: 0 };
const progress = (completed_steps: unknown = []) => ({
  data: [{ tenant_id: scope.tenantId, user_id: scope.personId, persona: 'school_admin', completed_steps }],
  meta: { hasMore: false },
});

describe('first-run generated operation boundary', () => {
  it('sends exact generated reads through the shared cookie transport, without caller scope or bearer', async () => {
    expect(createAuthenticatedApiClient).toBeTypeOf('function');
    const seen: Array<{ url: string | undefined; method: string | undefined; params: unknown; cookie: boolean | undefined; authorization: unknown }> = [];
    const adapter: AxiosAdapter = async (config) => {
      seen.push({ url: config.url, method: config.method, params: config.params,
        cookie: config.withCredentials, authorization: config.headers.Authorization });
      return { data: { success: true, data: config.url === '/onboarding/state' ? progress(['org_basics']) : counts },
        status: 200, statusText: 'OK', headers: { 'content-type': 'application/json' }, config };
    };
    backendApi.defaults.adapter = adapter;
    const signal = new AbortController().signal;
    expect(await firstRunPort.readStats(scope, signal)).toEqual(counts);
    expect(await firstRunPort.readProgress(scope, signal)).toEqual(['org_basics']);
    expect(seen).toEqual([
      { url: '/analytics/dashboard/stats', method: 'get', params: undefined, cookie: true, authorization: undefined },
      { url: '/onboarding/state', method: 'get', params: { limit: 100 }, cookie: true, authorization: undefined },
    ]);
  });

  it('refuses absent approver integration instead of granting the founder authority', async () => {
    await expect(firstRunPort.readApproval(scope, new AbortController().signal)).rejects.toBeInstanceOf(FirstRunUnavailable);
  });

  it('accepts server-confirmed zero but rejects omitted, negative, fractional or fabricated counts', () => {
    expect(decodeStats(counts)).toEqual(counts);
    for (const value of [null, [], {}, { ...counts, totalStaff: undefined },
      { ...counts, totalStudents: -1 }, { ...counts, totalClasses: 0.5 },
      { ...counts, pendingInvites: '0' }, { ...counts, totalClasses: Infinity }]) {
      expect(() => decodeStats(value)).toThrow('Dashboard counts could not be verified.');
    }
  });

  it('uses persisted step identifiers, never tenant presence, completed_at or skipped work', () => {
    expect(decodeProgress(progress(), scope)).toEqual([]);
    expect(decodeProgress(progress(['org_basics', 'roles']), scope)).toEqual(['org_basics', 'roles']);
    const saved = progress();
    Object.assign(saved.data[0], { completed_at: '2026-12-22', skipped_steps: ['roles'] });
    expect(decodeProgress(saved, scope)).toEqual([]);
    for (const steps of [[0], ['0'], ['made-up-step'], null]) {
      expect(() => decodeProgress(progress(steps), scope)).toThrow();
    }
  });

  it('does not borrow another tenant or person’s progress or mistake a truncated page for empty', () => {
    const saved = progress(['org_basics']);
    expect(decodeProgress(saved, { ...scope, tenantId: 'school-b-tenant' })).toEqual([]);
    expect(decodeProgress(saved, { ...scope, personId: 'person-b' })).toEqual([]);
    expect(() => decodeProgress({ data: [], meta: { hasMore: true } }, scope)).toThrow('Setup progress is incomplete.');
    expect(() => decodeProgress({}, scope)).toThrow('Invalid setup progress.');
  });

  it('does not borrow another persona’s saved steps', () => {
    const saved = progress(['org_basics']);
    Object.assign(saved.data[0], { persona: 'teacher' });
    expect(decodeProgress(saved, scope)).toEqual([]);
  });

  it('distinguishes exact release/authority refusals from ordinary failures, never prints response payloads', () => {
    for (const code of ['RELEASE.OPERATION.DISABLED', 'RELEASE_AUTHORITY_UNAVAILABLE', 'ACCESS.AUTHORITY.DENIED']) {
      expect(isFirstRunRefusal({ response: { data: { error: { code } } } })).toBe(true);
    }
    expect(isFirstRunRefusal(new FirstRunUnavailable())).toBe(true);
    expect(isFirstRunRefusal({ response: { status: 503, data: { error: { code: 'DATABASE_UNAVAILABLE' } } } })).toBe(false);
    expect(isFirstRunRefusal(new Error('offline'))).toBe(false);
  });
});
