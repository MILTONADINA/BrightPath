import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const mockGet = vi.fn();
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: (...a: unknown[]) => mockGet(...a), post: vi.fn() } }));

import OperatorControlPlaneAuditSearch from '@/pages/platform/OperatorControlPlaneAuditSearch';

/**
 * FR-002 (LB-06-F09): the operator view reads the scoped GET /audit/search
 * (never the unscoped platform audit routes), offers only control-plane
 * resource types and a tenant filter, and shows no payload.
 */
const empty = { data: { data: [], meta: { consistency: 'LIVE_KEYSET', limit: 25, hasMore: false, nextCursor: null, complete_cohort: false, integrity: 'UNVERIFIED' } } };

beforeEach(() => {
  mockGet.mockReset();
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
});

describe('FR-002 operator control-plane audit search', () => {
  it('FR-002: uses the scoped audit search only', async () => {
    mockGet.mockResolvedValue(empty);
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={qc}><MemoryRouter><OperatorControlPlaneAuditSearch /></MemoryRouter></QueryClientProvider>);
    await screen.findByText('No authorized records match');
    expect(mockGet.mock.calls.length).toBeGreaterThan(0);
    for (const call of mockGet.mock.calls) expect(call[0]).toBe('/audit/search');
  });

  it('FR-002: the resource filter offers only control-plane types and a tenant filter exists', async () => {
    mockGet.mockResolvedValue(empty);
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={qc}><MemoryRouter><OperatorControlPlaneAuditSearch /></MemoryRouter></QueryClientProvider>);
    await screen.findByText('No authorized records match');
    expect(screen.getByLabelText('Tenant ID')).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByLabelText('Resource type'));
    const listbox = await screen.findByRole('listbox');
    const options = within(listbox).getAllByRole('option').map((o) => o.textContent);
    expect(options).toEqual(['Any control-plane type', 'Tenant', 'SubscriptionPlan', 'entitlement']);
    fireEvent.click(within(listbox).getByText('Tenant'));
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    await waitFor(() =>
      expect(mockGet).toHaveBeenLastCalledWith('/audit/search', { params: { entity_type: 'Tenant', limit: 25 } }),
    );
  });
});
