/**
 * Feature 31 FR-045 (J169): the routed screen over the real API client, and its
 * menu entry by the stored grant.
 */
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NAV_OPERATION_BINDINGS, opensRoute } from '@/components/navigation/capability-projection/navOperationBindings';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import { backendApi } from '@/lib/api/backend-api-client';
import { recordScreenRoutes } from '@/routes/record-screens.routes';
import ReportCardDeliveryPolicyPage from './ReportCardDeliveryPolicyPage';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => 'school-a' }) }));
vi.mock('@/lib/web-session/session-mode', async (actual) => ({
  ...(await actual<typeof import('@/lib/web-session/session-mode')>()),
  isBffSessionMode: () => true,
}));
vi.mock('@/lib/api/auth/web-session', async (actual) => ({
  ...(await actual<typeof import('@/lib/api/auth/web-session')>()),
  currentCsrfToken: () => 'csrf-token',
}));

const ROUTE = '/records/report-card-delivery';
const original = backendApi.defaults.adapter;
const policy = {
  school_id: 'school-a', channels: ['portal'], recipient_relationships: ['guardian'],
  effective_from: '2027-02-01T00:00:00Z', effective_to: null, prepared_by: 'person-1',
};

let writes: { path: string; body: Record<string, unknown> }[];
let closed: boolean;

const answer = (config: InternalAxiosRequestConfig, status: number, data: unknown) => {
  const response = { status, statusText: '', headers: { 'content-type': 'application/json' }, config, data };
  if (status < 400) return response;
  throw new AxiosError(String(status), 'ERR_BAD_REQUEST', config, null, response);
};

beforeEach(() => {
  writes = [];
  closed = false;
  backendApi.defaults.adapter = async (config) => {
    const path = String(config.url);
    if (config.method === 'get') {
      if (closed) return answer(config, 404, { error: { code: 'RELEASE.OPERATION.DISABLED' } });
      const items = path.endsWith('versions')
        ? [{ ...policy, id: 'v-3', version_no: 3, published_by: 'person-2' }]
        : [{ ...policy, id: 'draft-1' }];
      return answer(config, 200, { success: true, data: { items, next_cursor: null }, meta: {} });
    }
    writes.push({ path, body: JSON.parse(String(config.data)) as Record<string, unknown> });
    return answer(config, 201, { success: true, data: {}, meta: {} });
  };
});
afterEach(() => {
  backendApi.defaults.adapter = original;
});

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ReportCardDeliveryPolicyPage />
    </QueryClientProvider>,
  );

describe('report card delivery policy screen', () => {
  it('is routed and offered to a holder of the stored grant only', () => {
    expect(recordScreenRoutes.map((route) => route.path)).toContain(ROUTE);
    const offered = (admitted: ReadonlySet<string>) => {
      const add = vi.fn();
      addBoundScreenNavItems(add, (path) => path in NAV_OPERATION_BINDINGS && opensRoute(path, NAV_OPERATION_BINDINGS[path], admitted));
      return add.mock.calls.map(([item]) => item.href);
    };
    expect(offered(new Set(['record-boundaries.report-card.issue']))).toContain(ROUTE);
    expect(offered(new Set(['BP-GRADE-PUBLISH-001']))).not.toContain(ROUTE);
  });

  it('publishes the shown draft over the latest version read', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Publish' }));
    const form = screen.getByRole('form', { name: 'Confirm publication' });
    form.querySelectorAll('input').forEach((input) => fireEvent.change(input, { target: { value: 'M-4' } }));
    fireEvent.submit(form);
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0].path).toBe('/report-cards/deliveries/policy-versions');
    expect(writes[0].body).toMatchObject({ draft_id: 'draft-1', base_version: 3, reason: 'M-4', evidence: 'M-4' });
  });

  it('says a switched-off release is not available, never that there is nothing', async () => {
    closed = true;
    show();
    expect(await screen.findByText("This is not available in your school's release.")).toBeTruthy();
    expect(screen.queryByText('No saved draft yet.')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
  });
});
