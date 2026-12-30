import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { PlatformNetwork } from '@/lib/api/platform';

const state = vi.hoisted(() => ({
  fetchNetworks: vi.fn<() => Promise<PlatformNetwork[]>>(),
  navigate: vi.fn<(to: string) => void>(),
}));

vi.mock('@/lib/api/platform', () => ({ fetchNetworks: state.fetchNetworks }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return { ...actual, useNavigate: () => state.navigate };
});

import NetworkManagement from '@/pages/platform/NetworkManagement';

const east: PlatformNetwork = { id: 'net-east', name: 'East Africa Federation', tenant_ids: ['t1', 't2'] };
const west: PlatformNetwork = { id: 'net-west', name: 'West Coast District' };

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <NetworkManagement />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  state.fetchNetworks.mockReset();
  state.navigate.mockReset();
});

describe('NetworkManagement', () => {
  it('reads the network list and keeps network creation disabled', async () => {
    state.fetchNetworks.mockResolvedValue([]);
    renderPage();
    expect(screen.getByRole('heading', { name: 'Network Management' })).toBeInTheDocument();
    await waitFor(() => expect(state.fetchNetworks).toHaveBeenCalledTimes(1));
    const create = screen.getAllByRole('button', { name: /create network/i });
    create.forEach((button) => expect(button).toBeDisabled());
    expect(state.navigate).not.toHaveBeenCalled();
  });

  it('does not claim "No networks yet" while the read is still pending', () => {
    state.fetchNetworks.mockReturnValue(new Promise(() => {}));
    renderPage();
    expect(screen.queryByText('No networks yet')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Manage' })).toBeNull();
  });

  it('shows the empty state when there are no networks', async () => {
    state.fetchNetworks.mockResolvedValue([]);
    renderPage();
    expect(await screen.findByRole('heading', { name: 'No networks yet' })).toBeInTheDocument();
    expect(screen.getByText('Network creation is coming soon')).toBeInTheDocument();
  });

  it('shows the error state (not the empty state) when the read fails, and Retry reads again', async () => {
    state.fetchNetworks.mockRejectedValueOnce(new Error('networks read failed'));
    renderPage();
    const retry = await screen.findByRole('button', { name: /retry|try again/i });
    expect(screen.queryByText('No networks yet')).toBeNull();

    state.fetchNetworks.mockResolvedValueOnce([east]);
    fireEvent.click(retry);
    expect(await screen.findByText('East Africa Federation')).toBeInTheDocument();
    expect(state.fetchNetworks).toHaveBeenCalledTimes(2);
  });

  it('renders a card per network with its name and id', async () => {
    state.fetchNetworks.mockResolvedValue([east, west]);
    renderPage();
    expect(await screen.findByText('East Africa Federation')).toBeInTheDocument();
    expect(screen.getByText('Network ID: net-east')).toBeInTheDocument();
    expect(screen.getByText('West Coast District')).toBeInTheDocument();
    expect(screen.getByText('Network ID: net-west')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Manage' })).toHaveLength(2);
    expect(screen.queryByText('No networks yet')).toBeNull();
  });

  it("Manage navigates to that network's page", async () => {
    state.fetchNetworks.mockResolvedValue([east, west]);
    renderPage();
    await screen.findByText('West Coast District');
    fireEvent.click(screen.getAllByRole('button', { name: 'Manage' })[1]);
    expect(state.navigate).toHaveBeenCalledWith('/platform/networks/net-west');
  });
});
