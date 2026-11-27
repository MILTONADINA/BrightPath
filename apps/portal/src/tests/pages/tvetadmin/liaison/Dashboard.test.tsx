import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'liaison' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' })
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() }
}));

const mockCreatePartnerMutate = vi.fn();
const readState = vi.hoisted(() => ({
  statsError: null as unknown,
  partnersError: null as unknown,
  placementsError: null as unknown,
  refetchStats: vi.fn(),
  refetchPartners: vi.fn(),
  refetchPlacements: vi.fn(),
}));
vi.mock('@/hooks/useTvet', () => ({
  useTVETLiaisonStats: () => ({ data: { totalPartners: 5, activePartners: 3, activePlacements: 10, pendingPlacements: 2 }, isLoading: false, error: readState.statsError, refetch: readState.refetchStats }),
  useTVETPartners: () => ({ data: [], isLoading: false, error: readState.partnersError, refetch: readState.refetchPartners }),
  useTVETPlacements: () => ({ data: [], error: readState.placementsError, refetch: readState.refetchPlacements }),
  useCreateTVETPartner: () => ({ mutate: mockCreatePartnerMutate, isPending: false }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ retry }: { retry?: () => void }) => (
    <button data-testid="error-state" data-retryable={typeof retry === 'function'}>error-state</button>
  ),
}));

vi.mock('date-fns', () => ({
  format: (_date: Date, _fmt: string) => '2026-01-01'
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: (props: any) => <div data-testid="progress" {...props} />
}));

import LiaisonDashboard from '@/pages/tvetadmin/liaison/Dashboard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('LiaisonDashboard', () => {
  beforeEach(() => {
    readState.statsError = null;
    readState.partnersError = null;
    readState.placementsError = null;
  });

  it('renders without crashing', () => {
    const { container } = wrap(<LiaisonDashboard />);
    expect(container).toBeTruthy();
  });

  it('renders Industrial Liaison Dashboard heading', () => {
    const { getByText } = wrap(<LiaisonDashboard />);
    expect(getByText('Industrial Liaison Dashboard')).toBeTruthy();
  });

  it('renders stat cards', () => {
    const { getAllByTestId } = wrap(<LiaisonDashboard />);
    const cards = getAllByTestId('card');
    expect(cards.length).toBeGreaterThan(0);
  });

  it('renders tabs', () => {
    const { getByTestId } = wrap(<LiaisonDashboard />);
    expect(getByTestId('tabs')).toBeTruthy();
  });

  it('shows empty partners state when no partners', () => {
    const { getByText } = wrap(<LiaisonDashboard />);
    expect(getByText('No Industry Partners')).toBeTruthy();
  });

  describe('Add Partner', () => {
    beforeEach(() => mockCreatePartnerMutate.mockClear());

    it('MOU Templates button is disabled (feature not yet built)', () => {
      const { getByLabelText } = wrap(<LiaisonDashboard />);
      expect((getByLabelText('MOU Templates (coming soon)') as HTMLButtonElement).disabled).toBe(true);
    });

    it('opens the Add Partner dialog when the header Add Partner button is clicked', () => {
      const { getByLabelText, queryByText, getByText } = wrap(<LiaisonDashboard />);
      expect(queryByText('Add Industry Partner')).toBeNull();
      fireEvent.click(getByLabelText('Add Partner'));
      expect(getByText('Add Industry Partner')).toBeTruthy();
    });

    it('opens the dialog from the empty-state Add First Partner button', () => {
      const { getByLabelText, getByText } = wrap(<LiaisonDashboard />);
      fireEvent.click(getByLabelText('Add First Partner'));
      expect(getByText('Add Industry Partner')).toBeTruthy();
    });

    it('disables submit until a company name is entered, then submits the payload', () => {
      const { getByLabelText } = wrap(<LiaisonDashboard />);
      fireEvent.click(getByLabelText('Add Partner'));
      // MUI Dialog portals into document.body with role="dialog"; scope the
      // submit lookup to that node so the header "Add Partner" button (always
      // enabled) is never picked up.
      const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
      expect(dialog).toBeTruthy();
      const submitBtn = Array.from(dialog.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === 'Add Partner',
      ) as HTMLButtonElement;
      expect(submitBtn).toBeTruthy();
      expect(submitBtn.disabled).toBe(true);

      const nameInput = dialog.querySelector('#company_name') as HTMLInputElement;
      fireEvent.change(nameInput, { target: { value: 'Acme Ltd' } });
      expect(submitBtn.disabled).toBe(false);
      fireEvent.click(submitBtn);
      expect(mockCreatePartnerMutate).toHaveBeenCalledWith(
        { company_name: 'Acme Ltd' },
        expect.objectContaining({ onSuccess: expect.any(Function) }),
      );
    });
  });

  it.each([
    ['statsError', 'liaison statistics'],
    ['partnersError', 'partners'],
    ['placementsError', 'placements'],
  ] as const)('renders a retryable error when %s fails', (field, _label) => {
    readState[field] = new Error(`${field} unavailable`);
    const { getByTestId, queryByText } = wrap(<LiaisonDashboard />);
    expect(getByTestId('error-state')).toHaveAttribute('data-retryable', 'true');
    expect(queryByText('Total Partners')).toBeNull();
  });
});
