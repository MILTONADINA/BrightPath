import { beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Feature 73 FR-006 (BP-BLUEPRINT-0445-001) with FR-019/FR-021: until the
 * backend admits a provider, the view keeps it a candidate with no connect or
 * enable control, and a release-disabled operation is undiscoverable (renders
 * as the empty state, naming nothing).
 */

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import {
  canConnect,
  canDisconnect,
  displayStatus,
  type IntegrationProjection,
} from './integration-status';
import {
  IntegrationsLoadError,
  classifyLoadFailure,
  fetchIntegrations,
} from './integrations-settings-api';

const row = (over: Partial<IntegrationProjection>): IntegrationProjection => ({
  id: 'r1',
  provider: 'zoom',
  is_active: false,
  custody_status: null,
  ...over,
});

const httpError = (status: number, code?: string) =>
  Object.assign(new Error('http'), { response: { status, data: code ? { error: { code } } : {} } });

function failGet(status: number, code?: string) {
  api.get.mockRejectedValue(httpError(status, code));
}

describe('FR-006 prototypes stay unavailable until the backend admits them', () => {
  // Return nothing: Vitest 4 runs a function returned from beforeEach as cleanup.
  beforeEach(() => {
    api.get.mockReset();
  });

  it.each([null, undefined, 'CANDIDATE', 'LIVE_PENDING_RELEASE', 'SOMETHING_NEW'])(
    'custody_status %s is a candidate with no connect control',
    (custody_status) => {
      const r = row({ custody_status });
      expect(displayStatus(r)).toBe('CANDIDATE');
      expect(canConnect(r)).toBe(false);
    },
  );

  it('only ENABLED reads as Live, and only when connected', () => {
    expect(displayStatus(row({ custody_status: 'ENABLED', is_active: true }))).toBe('LIVE');
    expect(displayStatus(row({ custody_status: 'ENABLED', is_active: false }))).toBe('NOT_CONFIGURED');
    expect(displayStatus(row({ custody_status: 'SANDBOX', is_active: true }))).toBe('SANDBOX');
    expect(displayStatus(row({ custody_status: 'NEEDS_REVALIDATION' }))).toBe('NEEDS_REAUTH');
    expect(displayStatus(row({ custody_status: 'DISABLED' }))).toBe('DISABLED');
  });

  it('a disabled-by-operator or non-delegated provider offers no connect', () => {
    expect(canConnect(row({ custody_status: 'DISABLED' }))).toBe(false);
    expect(canConnect(row({ provider: 'mpesa', custody_status: 'ENABLED' }))).toBe(false);
    expect(canConnect(row({ custody_status: 'SANDBOX' }))).toBe(true);
  });

  it('disconnect stays available as containment for a connected candidate', () => {
    expect(canDisconnect(row({ is_active: true }))).toBe(true);
    expect(canDisconnect(row({ is_active: false }))).toBe(false);
  });

  it('a release-disabled list is undiscoverable: empty, not an error', async () => {
    failGet(404, 'RELEASE.OPERATION.DISABLED');
    await expect(fetchIntegrations()).resolves.toEqual([]);
    expect(classifyLoadFailure(httpError(503, 'RELEASE.AUTHORITY.UNAVAILABLE'))).toBe('unavailable');
  });

  it('a role denial and a server failure are reported distinctly', async () => {
    failGet(403, 'AUTH.FORBIDDEN');
    await expect(fetchIntegrations()).rejects.toEqual(new IntegrationsLoadError('denied'));
    failGet(500);
    await expect(fetchIntegrations()).rejects.toEqual(new IntegrationsLoadError('error'));
  });

  it('caps the rendered list at 100 rows', async () => {
    api.get.mockResolvedValue({ data: Array.from({ length: 150 }, (_, i) => row({ id: `r${i}` })) });
    await expect(fetchIntegrations()).resolves.toHaveLength(100);
  });
});
