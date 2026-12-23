/**
 * Audit item J045: what the committed-record section shows while the capability
 * projection is loading or could not be read, with the real projection store and
 * hook (feature-31 Screen Requirements; INV-TRUTH-001).
 */
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('@/lib/api/backend-api-client', async () => {
  const { default: client } = await import('axios');
  return { backendApi: client.create() };
});
vi.mock('@/hooks/useTenantConfig', () => ({
  useTenantConfig: () => ({ locale: { timezone: 'Africa/Nairobi' }, isLoading: false }),
}));
const auth = vi.hoisted(() => ({ profile: { id: 'u1', tenant_id: 't1' } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }));

import { backendApi } from '@/lib/api/backendApi';
import { __resetProjectionStoreForTests } from '@/components/navigation/capability-projection/capabilityProjectionStore';
import { CommittedRegister } from './CommittedRegister';

const sessionId = '55555555-5555-4555-8555-555555555555';
let answer: 'pending' | 'fail' | 'no-authority' | 'ready';
let requests: string[];

const record = {
  commit_id: '44444444-4444-4444-8444-444444444444', session_id: sessionId, entry_count: 0,
  committed_at: '2026-12-22T08:05:00Z',
  marks: { paging_mode: 'LIVE_KEYSET', data: [], meta: { limit: 50, hasMore: false, nextCursor: null } },
};
const projection = () => ({
  release_state: answer === 'no-authority' ? 'AUTHORITY_UNAVAILABLE' : 'ADMITTED', reason_code: 'x', surface: 'portal',
  items: [{ operation_id: 'BP-ATTENDANCE-CORRECT-001', release_state: 'ADMITTED' }],
  meta: { limit: 100, has_more: false, next_cursor: null, complete: true },
});
const adapter = async (config: InternalAxiosRequestConfig) => {
  const url = config.url ?? '';
  requests.push(url);
  const reply = (data: unknown) => ({ data, status: 200, statusText: 'OK', headers: {}, config });
  if (url !== '/me/capabilities') return reply(record);
  if (answer === 'pending') return new Promise<never>(() => undefined);
  if (answer === 'fail') throw new AxiosError('offline', 'ERR_NETWORK', config);
  return reply(projection());
};
const original = backendApi.defaults.adapter;
const commitReads = () => requests.filter((url) => url.endsWith('/commit'));
const section = () => screen.getByRole('region', { name: 'Committed record' });

beforeEach(() => {
  requests = [];
  answer = 'ready';
  backendApi.defaults.adapter = adapter;
});
afterEach(() => {
  cleanup();
  backendApi.defaults.adapter = original;
  __resetProjectionStoreForTests();
});

describe('J045 committed record while the admission is unknown', () => {
  it('shows loading, not a refusal, while the projection is loading', () => {
    answer = 'pending';
    render(<CommittedRegister sessionId={sessionId} />);
    expect(screen.getByRole('progressbar', { name: 'Loading committed record' })).toBeInTheDocument();
    expect(section()).not.toHaveTextContent('not available');
    expect(commitReads()).toEqual([]);
  });

  it.each(['fail', 'no-authority'] as const)('%s: says it could not load and reads again on Retry', async (failed) => {
    answer = failed;
    render(<CommittedRegister sessionId={sessionId} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(section()).not.toHaveTextContent('not available');
    expect(section()).not.toHaveTextContent('release');
    expect(commitReads()).toEqual([]);
    answer = 'ready';
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText('Marks committed: 0')).toBeInTheDocument();
    expect(commitReads()).toHaveLength(1);
  });
});
