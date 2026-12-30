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

import { ConflictPreviewTab } from '@/components/attendance/ConflictPreviewTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockGetStatusIcon = vi.fn().mockReturnValue(<span data-testid="status-icon" />);
const mockGetStatusBadge = vi.fn().mockReturnValue(<span data-testid="status-badge" />);

const mockMergedRecords = [
  { student_id: 'stu-1', student_name: 'Alice Osei', status: 'present' as any, remarks: '' },
  { student_id: 'stu-2', student_name: 'Bob Kamau', status: 'absent' as any, remarks: 'Sick' },
];

const mockConflicts = [
  {
    local: { student_id: 'stu-1', student_name: 'Alice Osei', status: 'present' as any },
    server: { student_id: 'stu-1', student_name: 'Alice Osei', status: 'absent' as any },
    differences: [{ field: 'Status', local: 'present', server: 'absent' }],
  },
];

describe('ConflictPreviewTab', () => {
  it('reports zero total records and renders no record rows when nothing was merged', () => {
    const { getByText, queryByTestId } = wrap(
      <ConflictPreviewTab
        mergedRecords={[]}
        conflicts={[]}
        getStatusIcon={mockGetStatusIcon}
        getStatusBadge={mockGetStatusBadge}
      />
    );
    expect(getByText(/0 total records/i)).toBeInTheDocument();
    expect(queryByTestId('status-icon')).toBeNull();
    expect(queryByTestId('badge')).toBeNull();
  });

  it('shows total records count in preview text', () => {
    const { getByText } = wrap(
      <ConflictPreviewTab
        mergedRecords={mockMergedRecords}
        conflicts={[]}
        getStatusIcon={mockGetStatusIcon}
        getStatusBadge={mockGetStatusBadge}
      />
    );
    expect(getByText(/2 total records/i)).toBeTruthy();
  });

  it('renders student names from merged records', () => {
    const { getByText } = wrap(
      <ConflictPreviewTab
        mergedRecords={mockMergedRecords}
        conflicts={[]}
        getStatusIcon={mockGetStatusIcon}
        getStatusBadge={mockGetStatusBadge}
      />
    );
    expect(getByText('Alice Osei')).toBeTruthy();
    expect(getByText('Bob Kamau')).toBeTruthy();
  });

  it('shows remarks when present', () => {
    const { getByText } = wrap(
      <ConflictPreviewTab
        mergedRecords={mockMergedRecords}
        conflicts={[]}
        getStatusIcon={mockGetStatusIcon}
        getStatusBadge={mockGetStatusBadge}
      />
    );
    expect(getByText('Sick')).toBeTruthy();
  });

  it('shows Merged badge for conflicting records', () => {
    const { getAllByTestId } = wrap(
      <ConflictPreviewTab
        mergedRecords={mockMergedRecords}
        conflicts={mockConflicts}
        getStatusIcon={mockGetStatusIcon}
        getStatusBadge={mockGetStatusBadge}
      />
    );
    const badges = getAllByTestId('badge');
    expect(badges.some((b: HTMLElement) => b.textContent === 'Merged')).toBe(true);
  });

  it('renders inside scroll area', () => {
    const { getByTestId } = wrap(
      <ConflictPreviewTab
        mergedRecords={mockMergedRecords}
        conflicts={[]}
        getStatusIcon={mockGetStatusIcon}
        getStatusBadge={mockGetStatusBadge}
      />
    );
    expect(getByTestId('scroll-area')).toBeTruthy();
  });

  it('uses student_id slice when student_name is missing', () => {
    const records = [{ student_id: 'abcdef123456', status: 'present' as any }];
    const { getByText } = wrap(
      <ConflictPreviewTab
        mergedRecords={records}
        conflicts={[]}
        getStatusIcon={mockGetStatusIcon}
        getStatusBadge={mockGetStatusBadge}
      />
    );
    expect(getByText(/Student abcdef12/i)).toBeTruthy();
  });
});
