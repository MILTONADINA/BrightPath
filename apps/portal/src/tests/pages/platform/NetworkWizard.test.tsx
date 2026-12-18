import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockNavigate = vi.fn();

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate, useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/lib/api/platform', () => ({
  createNetwork: vi.fn().mockResolvedValue({ id: 'net-1', name: 'My Network' }),
}));

// Real ui/form + ui/input are used so react-hook-form state updates on typing
// and the genuine onSubmit (and the success path) runs end-to-end.

import NetworkWizard from '@/pages/platform/NetworkWizard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('NetworkWizard', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
  });

  it('starts on the Network Information step with USD prefilled and rejects a too-short name without creating a network', async () => {
    const { createNetwork } = await import('@/lib/api/platform');
    vi.mocked(createNetwork).mockClear();
    const { getByRole, getByText, findByText, getByPlaceholderText } = wrap(<NetworkWizard />);
    expect(getByRole('heading', { level: 1, name: 'Create Network' })).toBeInTheDocument();
    expect(getByText('Network Information')).toBeInTheDocument();
    expect(getByPlaceholderText('USD')).toHaveValue('USD');

    fireEvent.change(getByPlaceholderText('My School Network'), { target: { value: 'A' } });
    fireEvent.click(getByRole('button', { name: 'Continue' }));

    expect(await findByText('Name must be at least 2 characters')).toBeInTheDocument();
    expect(createNetwork).not.toHaveBeenCalled();
    expect(getByText('Network Information')).toBeInTheDocument();
  });

  // Regression for R8-18: the success path called a mis-destructured useState
  // value (`setNetworkId`), throwing after createNetwork resolved so the wizard
  // showed the error toast instead of advancing. A successful create must now
  // capture the id (no throw) and advance to step 2 ("Add Institutions").
  it('advances to step 2 after a successful network create without crashing', async () => {
    const { getByText, queryByText, getByPlaceholderText } = wrap(<NetworkWizard />);

    // "Add Institutions" is the always-visible step-2 label in the stepper, so
    // assert on text unique to the step-2 CARD body instead — it appears only
    // once the wizard actually advances.
    expect(queryByText('Add schools to your network')).toBeNull();

    fireEvent.change(getByPlaceholderText('My School Network'), {
      target: { value: 'My Network' },
    });

    fireEvent.click(getByText('Continue'));

    await waitFor(() => {
      expect(getByText('Add schools to your network')).toBeTruthy();
    });

    const { createNetwork } = await import('@/lib/api/platform');
    expect(createNetwork).toHaveBeenCalled();
  });
});
