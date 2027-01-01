/**
 * Feature 27 FR-012 (J166): the routed operator screen over the real API
 * client, and its menu entry.
 */
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NAV_OPERATION_BINDINGS, opensRoute } from '@/components/navigation/capability-projection/navOperationBindings';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import { backendApi } from '@/lib/api/backend-api-client';
import { platformRoutes } from '@/routes/platform.routes';
import OfflineBoundariesPage from './OfflineBoundariesPage';

vi.mock('@/lib/web-session/session-mode', async (actual) => ({
  ...(await actual<typeof import('@/lib/web-session/session-mode')>()),
  isBffSessionMode: () => true,
}));
vi.mock('@/lib/api/auth/web-session', async (actual) => ({
  ...(await actual<typeof import('@/lib/api/auth/web-session')>()),
  currentCsrfToken: () => 'csrf-token',
}));

const ROUTE = '/platform-admin/offline-boundaries';
const original = backendApi.defaults.adapter;
const row = {
  id: 'b-1', profile_id: 'P1', surface: 'pwa', journey_id: 'attendance', catalogue_operation_id: 'op.mark',
  custody_class: 'LOCAL', retention_rule: '7 days', purge_rule: 'on sign-out',
  effective_from: '2027-01-01T00:00:00Z', effective_to: null,
};

let writes: { path: string; body: Record<string, unknown> }[];
let readFails: boolean;
let refusal: string | null;

const answer = (config: InternalAxiosRequestConfig, status: number, data: unknown) => {
  const response = { status, statusText: '', headers: { 'content-type': 'application/json' }, config, data };
  if (status < 400) return response;
  throw new AxiosError(String(status), 'ERR_BAD_REQUEST', config, null, response);
};

beforeEach(() => {
  writes = [];
  readFails = false;
  refusal = null;
  backendApi.defaults.adapter = async (config) => {
    if (config.method === 'get') {
      if (readFails) return answer(config, 400, { error: { code: 'VALIDATION.FIELD.INVALID' } });
      return answer(config, 200, { success: true, data: { items: [row], next_cursor: null }, meta: {} });
    }
    writes.push({ path: String(config.url), body: JSON.parse(String(config.data)) as Record<string, unknown> });
    if (refusal) return answer(config, 409, { error: { code: refusal } });
    return answer(config, 201, { success: true, data: {}, meta: {} });
  };
});
afterEach(() => {
  backendApi.defaults.adapter = original;
});

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <OfflineBoundariesPage />
    </QueryClientProvider>,
  );

const end = async () => {
  fireEvent.click(await screen.findByRole('button', { name: 'End' }));
  const form = screen.getByRole('form', { name: 'Confirm end' });
  fireEvent.change(form.querySelector('input')!, { target: { value: '2027-02-01T10:00' } });
  fireEvent.submit(form);
};

describe('offline boundaries screen', () => {
  it('is routed and offered to a live platform operator only', () => {
    expect(platformRoutes.map((route) => route.path)).toContain(ROUTE);
    const offered = (admitted: ReadonlySet<string>) => {
      const add = vi.fn();
      addBoundScreenNavItems(add, (path) => path in NAV_OPERATION_BINDINGS && opensRoute(path, NAV_OPERATION_BINDINGS[path], admitted));
      return add.mock.calls.map(([item]) => item.href);
    };
    expect(offered(new Set(['BP-TENANT-PROVISION-001']))).toContain(ROUTE);
    expect(offered(new Set(['BP-GRADE-PUBLISH-001']))).not.toContain(ROUTE);
  });

  it('lists the rows and ends an open one', async () => {
    show();
    expect(await screen.findByText('pwa: attendance')).toBeTruthy();
    await end();
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0].path).toBe('/platform/offline-boundaries/b-1/end');
    expect(writes[0].body).toEqual({ effective_to: new Date('2027-02-01T10:00').toISOString() });
  });

  it('says when the row already ended', async () => {
    refusal = 'OFFLINE.BOUNDARY.CONFLICT';
    show();
    await end();
    expect(await screen.findByText(/already exists or has already ended/)).toBeTruthy();
  });

  it('never shows a failed read as an empty list', async () => {
    readFails = true;
    show();
    expect(await screen.findByText('Could not load. Try again.')).toBeTruthy();
    expect(screen.queryByText('No boundary rows yet.')).toBeNull();
  });
});
