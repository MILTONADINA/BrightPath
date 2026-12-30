/**
 * FR-005 (BP-RELEASE-AC-001): the privacy contact console is disabled in V1
 * (LB-08-RIGHTS-INCIDENT). The mounted route exposes no mutation control, the
 * client never posts, and the server's RELEASE.OPERATION.DISABLED answer is
 * shown as the disabled state (403 as denied).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Outlet, useRoutes } from 'react-router-dom';
import type { ReactNode } from 'react';

const ORG = '70000000-0000-4000-8000-000000000024';
const CASE_ID = '80000000-0000-4000-8000-000000000024';
const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG }),
}));
vi.mock('@/components/layout/RoleBasedLayout', () => ({
  RoleBasedLayout: () => <Outlet />,
}));
vi.mock('@/components/RBACRoute', () => ({
  RBACRoute: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

import { LOCALE_POLICY_PATHS, localePolicyRoutes } from './locale-policy.routes';

function Routes() {
  return useRoutes(localePolicyRoutes);
}

function renderConsole() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={[LOCALE_POLICY_PATHS.privacyRights]}>
      <QueryClientProvider client={client}>
        <Routes />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

const httpError = (status: number, code?: string) =>
  Object.assign(new Error('http'), {
    response: { status, data: code ? { code } : {}, headers: { 'x-request-id': 'req-5' } },
  });

async function lookUp() {
  const user = userEvent.setup();
  await user.type(await screen.findByRole('textbox', { name: 'Case reference' }), CASE_ID);
  await user.click(screen.getByRole('button', { name: 'Show receipt' }));
}

describe('FR-005 privacy console has no reachable success path', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it('exposes no open, approve, execute or erase control', async () => {
    renderConsole();
    await screen.findByRole('heading', { level: 1, name: 'Privacy requests' });
    const buttons = screen.getAllByRole('button').map((b) => b.textContent ?? '');
    expect(buttons).toEqual(['Show receipt']);
    for (const verb of [/open/i, /approve/i, /execute/i, /carry out/i, /erase/i, /delete/i, /create/i]) {
      expect(screen.queryByRole('button', { name: verb })).not.toBeInTheDocument();
    }
  });

  it('does not call the server until a full case reference is entered', async () => {
    const user = userEvent.setup();
    renderConsole();
    await user.type(await screen.findByRole('textbox', { name: 'Case reference' }), 'abc');
    expect(screen.getByRole('button', { name: 'Show receipt' })).toBeDisabled();
    expect(mockGet).not.toHaveBeenCalled();
  });

  it('shows the disabled state on RELEASE.OPERATION.DISABLED and never posts', async () => {
    mockGet.mockRejectedValue(httpError(404, 'RELEASE.OPERATION.DISABLED'));
    renderConsole();
    await lookUp();
    expect(await screen.findByRole('alert')).toHaveTextContent('This setting is not available for your school yet.');
    expect(mockGet).toHaveBeenCalledWith(`/privacy/rights-cases/${CASE_ID}`, {
      params: { organization_id: ORG },
    });
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('shows the denied state on 403', async () => {
    mockGet.mockRejectedValue(httpError(403));
    renderConsole();
    await lookUp();
    expect(await screen.findByRole('alert')).toHaveTextContent('You do not have permission');
    expect(mockGet).toHaveBeenCalledTimes(1);
    expect(mockGet).toHaveBeenCalledWith(`/privacy/rights-cases/${CASE_ID}`, {
      params: { organization_id: ORG },
    });
    expect(screen.queryByRole('heading', { name: 'Case receipt' })).not.toBeInTheDocument();
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('states a partly complete receipt clearly, with holds listed separately', async () => {
    mockGet.mockResolvedValue({
      data: {
        id: CASE_ID,
        organization_id: ORG,
        right_kind: 'erasure',
        state: 'erasure_in_progress',
        clock_origin: '2026-11-01T00:00:00.000Z',
        deadline_policy_ref: null,
        matrix_version: null,
        request_count: 1,
        work_items: [
          { id: 'w1', copy_kind: 'primary', copy_ref: 'r1', state: 'completed', exception_ground: null, failure_class: null, attempts: 1 },
          { id: 'w2', copy_kind: 'search', copy_ref: 'r2', state: 'pending', exception_ground: null, failure_class: null, attempts: 0 },
          { id: 'w3', copy_kind: 'backup', copy_ref: 'r3', state: 'lawfully_excepted', exception_ground: 'retention:x', failure_class: null, attempts: 0 },
        ],
      },
    });
    renderConsole();
    await lookUp();
    expect(await screen.findByText(/^Partly complete/)).toHaveTextContent('Completed for 1 of 3 places.');
    expect(screen.getByRole('list', { name: 'Holds and exceptions' })).toHaveTextContent('Reason: retention:x');
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Show receipt']);
    expect(mockPost).not.toHaveBeenCalled();
  });
});
