/**
 * Feature 47 CO-4 (J174): the routed screen over the real API client, and its
 * menu entry by the stored grant.
 */
import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routeAdmittedByGrant } from '@/components/navigation/capability-projection/grantRouting';
import { NAV_OPERATION_BINDINGS, opensRoute } from '@/components/navigation/capability-projection/navOperationBindings';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import { backendApi } from '@/lib/api/backend-api-client';
import { recordScreenRoutes } from '@/routes/record-screens.routes';
import AlumniCostApprovalsPage from './AlumniCostApprovalsPage';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => 'school-a' }) }));
vi.mock('@/lib/web-session/session-mode', async (actual) => ({
  ...(await actual<typeof import('@/lib/web-session/session-mode')>()),
  isBffSessionMode: () => true,
}));
vi.mock('@/lib/api/auth/web-session', async (actual) => ({
  ...(await actual<typeof import('@/lib/api/auth/web-session')>()),
  currentCsrfToken: () => 'csrf-token',
}));

const ROUTE = '/records/alumni-cost-approvals';
const ID = 'alumni.cost_owner.request';
const original = backendApi.defaults.adapter;

type Row = Record<string, unknown>;
const receipt = (id: string, operation: string, version: number, values: Row): Row => ({
  id, operation, version, values, reason: 'Budget', evidenceRef: 'B-1', provenance: 'Minutes', createdAt: `2027-01-0${version}T00:00:00Z`,
});
const request = receipt('req-1', 'COST_REQUEST', 1, {
  purpose: 'NEWSLETTER', channel: 'SMS', budgetReference: 'BUD-7', amountMinor: '250000', currency: 'KES', expiresAt: null,
});

let rows: Row[];
let writes: { path: string; body: Row }[];
let readFails: boolean;
let refusal: string | null;

const answer = (config: InternalAxiosRequestConfig, status: number, data: unknown) => {
  const response = { status, statusText: '', headers: { 'content-type': 'application/json' }, config, data };
  if (status < 400) return response;
  throw new AxiosError(String(status), 'ERR_BAD_REQUEST', config, null, response);
};

beforeEach(() => {
  rows = [request];
  writes = [];
  readFails = false;
  refusal = null;
  backendApi.defaults.adapter = async (config) => {
    if (config.method === 'get') {
      if (readFails) return answer(config, 400, { error: { code: 'VALIDATION.FIELD.INVALID' } });
      // Two pages, so the latest decision is on the second.
      const { after } = (config.params ?? {}) as { after?: string };
      const page = after ? rows.slice(1) : rows.slice(0, 1);
      const nextCursor = !after && rows.length > 1 ? 'more' : null;
      return answer(config, 200, { success: true, data: { data: page, nextCursor, pagination: 'LIVE_KEYSET' }, meta: {} });
    }
    writes.push({ path: String(config.url), body: JSON.parse(String(config.data)) as Row });
    if (refusal) return answer(config, 400, { error: { code: refusal } });
    return answer(config, 201, { success: true, data: {}, meta: {} });
  };
});
afterEach(() => {
  backendApi.defaults.adapter = original;
});

const show = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AlumniCostApprovalsPage />
    </QueryClientProvider>,
  );

const fillEvidence = () => {
  const form = screen.getByRole('form', { name: /Confirm/ });
  const field = (name: RegExp) => form.querySelector<HTMLInputElement>(`#${CSS.escape(Array.from(form.querySelectorAll('label')).find((l) => name.test(l.textContent ?? ''))!.htmlFor)}`)!;
  fireEvent.change(field(/^Reason/), { target: { value: 'Agreed' } });
  fireEvent.change(field(/^Evidence reference/), { target: { value: 'M-4' } });
  fireEvent.change(field(/^Source of the evidence/), { target: { value: 'Board' } });
  fireEvent.submit(form);
};

describe('alumni cost approvals screen', () => {
  it('is routed and offered to a holder of the stored grant only', () => {
    expect(recordScreenRoutes.map((route) => route.path)).toContain(ROUTE);
    const offered = (admitted: ReadonlySet<string>) => {
      const add = vi.fn();
      addBoundScreenNavItems(add, (path) => path in NAV_OPERATION_BINDINGS && opensRoute(path, NAV_OPERATION_BINDINGS[path], admitted));
      return add.mock.calls.map(([item]) => item.href);
    };
    const now = Date.now();
    const projection = (...ids: string[]) => ({ status: 'ready' as const, admitted: new Set(ids), fetchedAtMs: now });
    expect(offered(new Set([ID]))).toContain(ROUTE);
    expect(offered(new Set(['BP-GRADE-PUBLISH-001']))).not.toContain(ROUTE);
    expect(routeAdmittedByGrant(ROUTE, projection(ID), undefined, now)).toBe(true);
    expect(routeAdmittedByGrant(ROUTE, projection(), undefined, now)).toBe(false);
    // The named approver, who holds no preparer grant.
    const approver = 'alumni.cost_owner_approval.list';
    expect(offered(new Set([approver]))).toContain(ROUTE);
    expect(routeAdmittedByGrant(ROUTE, projection(approver), undefined, now)).toBe(true);
  });

  it('approves the request it showed, with the latest version from every page', async () => {
    rows = [request, receipt('rev-1', 'COST_REVOKE', 2, { purpose: 'NEWSLETTER', channel: 'SMS' })];
    show();
    expect(await screen.findByText(/250000 minor units of KES, budget BUD-7/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    fillEvidence();
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0].path).toBe('/alumni/cost-owner-approvals/req-1/approve');
    expect(writes[0].body).toMatchObject({ expectedVersion: 2, reason: 'Agreed', evidenceRef: 'M-4', provenance: 'Board' });
  });

  it('revokes the approval in force', async () => {
    rows = [request, receipt('app-1', 'COST_APPROVE', 2, { ...(request.values as Row), requestId: 'req-1' })];
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Revoke' }));
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
    fillEvidence();
    await waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0].path).toBe('/alumni/cost-owner-approvals/revocations');
    expect(writes[0].body).toMatchObject({ expectedVersion: 2, purpose: 'NEWSLETTER', channel: 'SMS' });
  });

  it('says why a self-approval was refused', async () => {
    refusal = 'ALUMNI_POLICY_SELF_APPROVAL';
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    fillEvidence();
    expect(await screen.findByText(/Another person named by the school must approve it/)).toBeTruthy();
  });

  it('never shows a failed read as an empty list', async () => {
    readFails = true;
    show();
    expect(await screen.findByText('Could not load. Try again.')).toBeTruthy();
    expect(screen.queryByText('No requests yet.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeTruthy();
  });
});
