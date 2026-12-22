import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const mockDorms = vi.fn(() => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }));
const mockRooms = vi.fn(() => ({ data: [], isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }));
let boardingStatsError: Error | null = null;

vi.mock('@/hooks/useBoarding', () => ({
  useDormitories: () => mockDorms(),
  useDormitoryRooms: () => mockRooms(),
  useBoardingStats: () => ({ data: [], isLoading: false, error: boardingStatsError, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() })
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ children, ...props }: any) => <div data-testid="progress" {...props}>{children}</div>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

import DormitoryManagement from '@/pages/boarding/DormitoryManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('DormitoryManagement', () => {
  it('INV-TRUTH-001: distinguishes a boarding stats outage from zero rooms', () => { boardingStatsError = new Error('offline'); const { getByTestId, queryByText } = wrap(<DormitoryManagement />); expect(getByTestId('errorstate')).toBeTruthy(); expect(queryByText('Total Rooms')).toBeNull(); boardingStatsError = null; });
  it('shows the Dormitory Management header with "No dormitories" and "No rooms" empty states when nothing is configured', () => {
    const { getByTestId, getByText, queryByTestId } = wrap(<DormitoryManagement />);
    expect(getByTestId('pageheader')).toHaveAttribute('title', 'Dormitory Management');
    expect(getByText('No dormitories')).toBeInTheDocument();
    expect(getByText('No rooms')).toBeInTheDocument();
    expect(queryByTestId('errorstate')).toBeNull();
  });

  it('renders dormitory Type/Location/Status from the mapped hook shape', () => {
    // useDormitories maps backend is_active/gender_restriction/building_number
    // → status/dormitory_type/location; the page receives this mapped shape.
    mockDorms.mockReturnValueOnce({
      data: [
        { id: 'd1', name: 'Blue House', dormitory_type: 'male', capacity: 50, status: 'active', location: 'Block A', gender_restriction: 'male', building_number: 'Block A', is_active: true },
      ],
      isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn(),
    } as any);
    const { getByText } = wrap(<DormitoryManagement />);
    expect(getByText('Blue House')).toBeTruthy();
    expect(getByText('male')).toBeTruthy();     // Type column (dormitory_type)
    expect(getByText('Block A')).toBeTruthy();   // Location column (building_number)
    expect(getByText('active')).toBeTruthy();    // Status column (is_active)
  });

  it('renders the room Floor from the mapped floor_number column', () => {
    mockRooms.mockReturnValueOnce({
      data: [
        { id: 'r1', dormitory_id: 'd1', room_number: '101', floor: 2, floor_number: 2, capacity: 4, room_type: 'standard', dormitories: { name: 'Blue House' } },
      ],
      isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn(),
    } as any);
    const { getByText } = wrap(<DormitoryManagement />);
    expect(getByText('101')).toBeTruthy();
    expect(getByText('2')).toBeTruthy();         // Floor column (floor ← floor_number)
  });
});
