import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

// R9-29: the page must wire the per-pack Download button to the real
// downloadPack mutation exposed by useOfflinePacks.
// R10-16: the course/department dropdowns must render the options returned by
// the (now correctly-wired) reference-data hooks.
const mockDownload = vi.fn();
let mockPacks: any[] = [];
let mockCourses: any[] = [];
let mockDepartments: any[] = [];
const readFailures = vi.hoisted(() => ({ packs: null as Error | null, courses: null as Error | null, departments: null as Error | null }));
vi.mock('@/hooks/useOfflinePacks', () => ({
  useOfflinePacksForPage: () => ({ data: mockPacks, error: readFailures.packs, refetch: vi.fn() }),
  useCoursesForPacks: () => ({ data: mockCourses, error: readFailures.courses, refetch: vi.fn() }),
  useDepartmentsForPacks: () => ({ data: mockDepartments, error: readFailures.departments, refetch: vi.fn() }),
  useCreatePackForPage: () => ({ mutate: vi.fn(), isPending: false }),
  useOfflinePacks: () => ({ downloadPack: mockDownload, canDownload: false, isDownloading: false }),
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title }: any) => <div data-testid="packs-error">{title}</div>,
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: any) => (
    <button onClick={onClick} disabled={disabled}>{children}</button>
  ),
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, ...props }: any) => <div data-testid="dialog" {...props}>{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
  DialogTrigger: ({ children, ...props }: any) => <div data-testid="dialogtrigger" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({ Input: (props: any) => <input data-testid="input" {...props} /> }));
vi.mock('@/components/ui/label', () => ({ Label: ({ children, ...props }: any) => <label {...props}>{children}</label> }));
vi.mock('@/components/ui/textarea', () => ({ Textarea: (props: any) => <textarea data-testid="textarea" {...props} /> }));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

import OfflinePacksManagement from '@/pages/OfflinePacksManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('OfflinePacksManagement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPacks = [];
    mockCourses = [];
    mockDepartments = [];
    readFailures.packs = null;
    readFailures.courses = null;
    readFailures.departments = null;
  });

  it('shows the Offline Content Packs heading and a "No offline packs yet" empty state when there are no packs', () => {
    const { getByRole, queryByTestId } = wrap(<OfflinePacksManagement />);
    expect(getByRole('heading', { level: 1, name: 'Offline Content Packs' })).toBeInTheDocument();
    expect(getByRole('heading', { level: 3, name: 'No offline packs yet' })).toBeInTheDocument();
    expect(queryByTestId('packs-error')).toBeNull();
  });

  it('does not advertise an analytics-only call as a content download', () => {
    mockPacks = [{ id: 'pack-1', name: 'Math T1', description: 'd', size_bytes: 1024 }];
    wrap(<OfflinePacksManagement />);
    const downloadBtn = screen.getByText('Content download unavailable').closest('button')!;
    fireEvent.click(downloadBtn);
    expect(downloadBtn).toBeDisabled();
    expect(mockDownload).not.toHaveBeenCalled();
  });

  it('renders course and department dropdown options from the reference hooks (R10-16)', () => {
    mockCourses = [
      { id: 'c1', name: 'Mathematics' },
      { id: 'c2', name: 'Science' },
    ];
    mockDepartments = [
      { id: 'd1', name: 'Sciences' },
      { id: 'd2', name: 'Humanities' },
    ];
    wrap(<OfflinePacksManagement />);
    // The create dialog is always mounted (mocked Dialog renders children).
    expect(screen.getByText('Mathematics')).toBeTruthy();
    expect(screen.getByText('Science')).toBeTruthy();
    expect(screen.getByText('Sciences')).toBeTruthy();
    expect(screen.getByText('Humanities')).toBeTruthy();
  });

  it.each(['packs', 'courses', 'departments'] as const)('renders an error instead of empty pack content when %s rejects', (read) => {
    readFailures[read] = new Error('offline');
    wrap(<OfflinePacksManagement />);
    expect(screen.getByTestId('packs-error')).toHaveTextContent('Failed to load offline packs');
    expect(screen.queryByText('No offline packs yet')).toBeNull();
    expect(screen.queryByText('Create Pack')).toBeNull();
  });
});
