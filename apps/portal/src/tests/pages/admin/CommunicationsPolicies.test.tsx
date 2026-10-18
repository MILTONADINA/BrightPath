import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const toastSuccess = vi.fn();
const toastError = vi.fn();
vi.mock('sonner', () => ({ toast: { success: (...a: unknown[]) => toastSuccess(...a), error: (...a: unknown[]) => toastError(...a) } }));

const fetchPolicies = vi.fn();
const updatePolicies = vi.fn();
vi.mock('@/lib/api/communication', () => ({
  fetchCommunicationPolicies: () => fetchPolicies(),
  updateCommunicationPolicies: (p: unknown) => updatePolicies(p),
}));

import CommunicationsPolicies from '@/pages/admin/CommunicationsPolicies';

const ALL_TRUE = {
  parents_can_message_teachers: true,
  parents_can_message_principal: true,
  teachers_can_message_parents: true,
  require_mass_message_approval: true,
  allow_cross_department: true,
  principal_can_broadcast: true,
  hod_can_broadcast_department: true,
};

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
  );
};

describe('CommunicationsPolicies', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fetchPolicies.mockResolvedValue({ ...ALL_TRUE });
    updatePolicies.mockResolvedValue({ ...ALL_TRUE });
  });

  const switchInput = (container: HTMLElement, id: string) =>
    container.querySelector<HTMLInputElement>(`input#${id}`)!;

  it('loads policies and renders controlled switches', async () => {
    const { container } = wrap(<CommunicationsPolicies />);
    await waitFor(() => expect(fetchPolicies).toHaveBeenCalled());
    await screen.findByRole('button', { name: /Save changes/i });
    expect(switchInput(container, 'parents_can_message_teachers').checked).toBe(true);
  });

  it('persists toggled state to the backend on save', async () => {
    const { container } = wrap(<CommunicationsPolicies />);
    await screen.findByRole('button', { name: /Save changes/i });
    fireEvent.click(switchInput(container, 'parents_can_message_teachers'));
    fireEvent.click(screen.getByRole('button', { name: /Save changes/i }));
    await waitFor(() => expect(updatePolicies).toHaveBeenCalled());
    expect(updatePolicies.mock.calls[0][0]).toMatchObject({ parents_can_message_teachers: false });
    await waitFor(() => expect(toastSuccess).toHaveBeenCalled());
  });

  it('shows an error toast when saving fails', async () => {
    updatePolicies.mockRejectedValueOnce(new Error('boom'));
    wrap(<CommunicationsPolicies />);
    await screen.findByRole('button', { name: /Save changes/i });
    fireEvent.click(screen.getByRole('button', { name: /Save changes/i }));
    await waitFor(() => expect(toastError).toHaveBeenCalled());
  });
});
