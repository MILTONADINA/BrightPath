import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: (...a: unknown[]) => post(...a) } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => 'org-a' }) }));

import {
  RequireOperation,
  RevokedEntitlementNavigation,
} from '@/pages/principal/RevokedEntitlementNavigation';
import { filterEntitledActions } from '@/pages/principal/RevokedEntitlementNavigation.helpers';

const actions = [
  { label: 'Approvals', to: '/principal/approvals', operationId: 'approvals.request.decide' },
  { label: 'Broadcast', to: '/principal/broadcast', operationId: 'broadcast.message.send' },
];

function wrap(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('RevokedEntitlementNavigation (FR-018)', () => {
  // Braces matter: `post.mockReset()` returns the mock itself, and vitest
  // treats a function returned from beforeEach as that test's teardown hook —
  // the bare arrow re-invoked the mock with no URL/body at cleanup.
  beforeEach(() => {
    post.mockReset();
  });

  it('keeps only actions the server allowed; a missing decision hides the action', () => {
    expect(filterEntitledActions(actions, { 'approvals.request.decide': { allowed: true, operationId: 'x' } })).toEqual([actions[0]]);
  });

  it('removes a revoked action from navigation', async () => {
    post.mockImplementation((_url: string, body: { operation_id: string }) =>
      Promise.resolve({ data: { allowed: body.operation_id === 'broadcast.message.send', operationId: body.operation_id } }),
    );
    wrap(<RevokedEntitlementNavigation actions={actions} />);
    expect(await screen.findByText('Broadcast')).toBeInTheDocument();
    expect(screen.queryByText('Approvals')).not.toBeInTheDocument();
  });

  it('refuses the direct URL or deep link when the server denies', async () => {
    post.mockResolvedValue({ data: { allowed: false, operationId: 'approvals.request.decide', reason: 'NO_GRANT' } });
    wrap(<RequireOperation operationId="approvals.request.decide"><p>secret page</p></RequireOperation>);
    expect(await screen.findByText('This page is not available to you.')).toBeInTheDocument();
    expect(screen.queryByText('secret page')).not.toBeInTheDocument();
  });

  it('fails closed when the check cannot be reached', async () => {
    post.mockRejectedValue(new Error('offline'));
    wrap(<RequireOperation operationId="approvals.request.decide"><p>secret page</p></RequireOperation>);
    expect(await screen.findByText('This page is not available to you.')).toBeInTheDocument();
  });
});
