import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/scroll-area', () => ({
  ScrollArea: ({ children, ...props }: any) => <div data-testid="scroll-area" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>,
}));

vi.mock('@/lib/constants/attendance', () => ({
  AttendanceStatus: {},
  ATTENDANCE_STATUS_VALUES: { PRESENT: 'present', ABSENT: 'absent', LATE: 'late' },
}));

import { ConflictCompareTab } from '@/components/attendance/ConflictCompareTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockGetStatusIcon = vi.fn().mockReturnValue(<span data-testid="status-icon" />);
const mockGetStatusBadge = vi.fn().mockReturnValue(<span data-testid="status-badge" />);

const mockConflicts = [
  {
    local: { student_id: 'stu-1', student_name: 'Alice Osei', status: 'present' as any, remarks: 'On time' },
    server: { student_id: 'stu-1', student_name: 'Alice Osei', status: 'absent' as any, remarks: '' },
    differences: [{ field: 'Status', local: 'present', server: 'absent' }],
  },
];

describe('ConflictCompareTab', () => {
  it('renders without crashing', () => {
    const { container } = wrap(
      <ConflictCompareTab conflicts={[]} getStatusIcon={mockGetStatusIcon} getStatusBadge={mockGetStatusBadge} />
    );
    expect(container).toBeTruthy();
  });

  it('shows empty state when no conflicts', () => {
    const { getByText } = wrap(
      <ConflictCompareTab conflicts={[]} getStatusIcon={mockGetStatusIcon} getStatusBadge={mockGetStatusBadge} />
    );
    expect(getByText(/no conflicts found/i)).toBeTruthy();
  });

  it('renders conflict items when conflicts exist', () => {
    const { getByText } = wrap(
      <ConflictCompareTab conflicts={mockConflicts} getStatusIcon={mockGetStatusIcon} getStatusBadge={mockGetStatusBadge} />
    );
    expect(getByText('Alice Osei')).toBeTruthy();
  });

  it('shows difference count badge', () => {
    const { getAllByTestId } = wrap(
      <ConflictCompareTab conflicts={mockConflicts} getStatusIcon={mockGetStatusIcon} getStatusBadge={mockGetStatusBadge} />
    );
    expect(getAllByTestId('badge').length).toBeGreaterThan(0);
  });

  it('shows "Your Offline Changes" label', () => {
    const { getByText } = wrap(
      <ConflictCompareTab conflicts={mockConflicts} getStatusIcon={mockGetStatusIcon} getStatusBadge={mockGetStatusBadge} />
    );
    expect(getByText('Your Offline Changes')).toBeTruthy();
  });

  it('shows "Server Data" label', () => {
    const { getByText } = wrap(
      <ConflictCompareTab conflicts={mockConflicts} getStatusIcon={mockGetStatusIcon} getStatusBadge={mockGetStatusBadge} />
    );
    expect(getByText('Server Data')).toBeTruthy();
  });

  it('shows differences section', () => {
    const { getByText } = wrap(
      <ConflictCompareTab conflicts={mockConflicts} getStatusIcon={mockGetStatusIcon} getStatusBadge={mockGetStatusBadge} />
    );
    expect(getByText('Differences:')).toBeTruthy();
  });

  it('renders inside scroll area', () => {
    const { getByTestId } = wrap(
      <ConflictCompareTab conflicts={mockConflicts} getStatusIcon={mockGetStatusIcon} getStatusBadge={mockGetStatusBadge} />
    );
    expect(getByTestId('scroll-area')).toBeTruthy();
  });
});
