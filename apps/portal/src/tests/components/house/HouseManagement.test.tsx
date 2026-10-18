import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { createWrite, awardWrite, toastSuccess, toastError } = vi.hoisted(() => ({
  createWrite: vi.fn(),
  awardWrite: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));
const houseRead = vi.hoisted(() => ({
  data: [] as any[],
  isLoading: false,
  error: null as Error | null,
  refetch: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: { success: toastSuccess, error: toastError } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/queries/useAdvancedFeatures', () => ({
  useCreateHouse: () => ({
    mutateAsync: async (input: unknown) => {
      try { return await createWrite(input); }
      catch (error) { toastError((error as Error).message); throw error; }
    },
  }),
  useAwardHousePoints: () => ({
    mutateAsync: async (input: unknown) => {
      try { return await awardWrite(input); }
      catch (error) { toastError((error as Error).message); throw error; }
    },
  }),
  useHouseLeaderboard: () => houseRead,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <div>{title}<button onClick={retry}>Retry</button></div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: any) => <button onClick={onClick} disabled={disabled}>{children}</button>
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange }: any) => <div onClick={() => onValueChange?.('h1')}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children }: any) => <button>{children}</button>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea {...props} />
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
}));

import { HouseManagementPage } from '@/components/house/HouseManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('HouseManagementPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    houseRead.data = [
      { house: { id: 'h1', name: 'Red House', color: '#ff0000', motto: 'Forward' }, totalPoints: 37 },
      { house: { id: 'h2', name: 'Blue House', color: '#0000ff' }, totalPoints: -4 },
    ];
    houseRead.isLoading = false;
    houseRead.error = null;
    houseRead.refetch = vi.fn();
  });

  it('renders HouseManagementPage without crashing', () => {
    const { container } = wrap(<HouseManagementPage />);
    expect(container).toBeTruthy();
  });

  it('preserves the exhaustive authoritative leaderboard order and signed totals', () => {
    wrap(<HouseManagementPage />);
    const totals = screen.getAllByText(/^(37|-4)$/).map((node) => node.textContent);
    expect(totals.slice(0, 2)).toEqual(['37', '-4']);
    const red = screen.getAllByText('Red House')[0];
    const blue = screen.getAllByText('Blue House')[0];
    expect(red.compareDocumentPosition(blue) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('uses all 101 exhaustive leaderboard houses in the action selector', () => {
    houseRead.data = Array.from({ length: 101 }, (_, index) => ({
      house: { id: `h${index}`, name: `House ${index}`, color: '#123456' },
      totalPoints: 101 - index,
    }));
    wrap(<HouseManagementPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Award Points' }));
    expect(screen.getByRole('button', { name: 'House 100' })).toBeInTheDocument();
  });

  it('renders an actionable read error instead of zero standings', () => {
    houseRead.data = [];
    houseRead.error = new Error('leaderboard unavailable');
    wrap(<HouseManagementPage />);
    expect(screen.getByText('House data unavailable')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(houseRead.refetch).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('House Leaderboard')).not.toBeInTheDocument();
  });

  it('shows the shared create error and keeps the dialog open when creation is rejected', async () => {
    createWrite.mockRejectedValueOnce(new Error('House service unavailable'));
    wrap(<HouseManagementPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Create House' }));
    fireEvent.change(screen.getByPlaceholderText(/Gryffindor/), { target: { value: 'Blue House' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Create House' }).slice(-1)[0]);

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('House service unavailable'));
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(screen.getByText('Create New House')).toBeInTheDocument();
  });

  it('shows the shared award error and keeps the dialog open when awarding is rejected', async () => {
    awardWrite.mockRejectedValueOnce(new Error('Points service unavailable'));
    wrap(<HouseManagementPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Award Points' }));
    fireEvent.click(screen.getByRole('button', { name: 'Red House' }));
    fireEvent.change(screen.getByPlaceholderText(/Why are these points/), { target: { value: 'Service' } });
    fireEvent.click(screen.getAllByRole('button', { name: 'Award Points' }).slice(-1)[0]);

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Points service unavailable'));
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(screen.getByText('Award House Points')).toBeInTheDocument();
  });
});
