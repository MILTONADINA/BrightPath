import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
    useParams: () => ({}),
    useLocation: () => ({
      pathname: '/',
      search: '',
      hash: '',
      state: null,
      key: 'default',
    }),
  };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: {
    log: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
    info: vi.fn(),
  },
}));

vi.mock('@/lib/constants/attendance', () => ({
  AttendanceStatus: {},
  ATTENDANCE_STATUS_VALUES: {
    PRESENT: 'present',
    ABSENT: 'absent',
    LATE: 'late',
  },
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) =>
    open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => (
    <div data-testid="dialog-content">{children}</div>
  ),
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => (
    <div data-testid="dialog-footer">{children}</div>
  ),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => (
    <button onClick={onClick} {...props}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div data-testid="alert">{children}</div>,
  AlertDescription: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: any) => <div data-testid="tabs">{children}</div>,
  TabsContent: ({ children }: any) => <div>{children}</div>,
  TabsList: ({ children }: any) => <div>{children}</div>,
  TabsTrigger: ({ children }: any) => <button type="button">{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => (
    <span data-testid="badge" {...props}>
      {children}
    </span>
  ),
}));

vi.mock('@/components/attendance/ConflictCompareTab', () => ({
  ConflictCompareTab: () => <div data-testid="conflict-compare-tab" />,
}));

vi.mock('@/components/attendance/ConflictPreviewTab', () => ({
  ConflictPreviewTab: () => <div data-testid="conflict-preview-tab" />,
}));

import { ConflictResolutionDialog } from '@/components/attendance/ConflictResolutionDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );

const mockConflictData = {
  local: [
    {
      student_id: 'stu-1',
      student_name: 'Alice Osei',
      status: 'present' as any,
      remarks: 'On time',
    },
  ],
  server: [
    {
      student_id: 'stu-1',
      student_name: 'Alice Osei',
      status: 'absent' as any,
      remarks: '',
    },
  ],
  description: 'Conflict detected in attendance session',
  sessionInfo: {
    class_name: 'Grade 5A',
    date: '2025-01-15',
    period: 'Morning',
  },
};

describe('ConflictResolutionDialog', () => {
  it('renders nothing when conflictData is null', () => {
    const { container } = wrap(
      <ConflictResolutionDialog
        open={true}
        onClose={vi.fn()}
        onResolve={vi.fn()}
        conflictData={null}
      />,
    );
    expect(container.firstChild).toBeNull();
  });

  it('renders nothing when open is false', () => {
    const { queryByTestId } = wrap(
      <ConflictResolutionDialog
        open={false}
        onClose={vi.fn()}
        onResolve={vi.fn()}
        conflictData={mockConflictData}
      />,
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders dialog when open is true with conflict data', () => {
    const { getByTestId } = wrap(
      <ConflictResolutionDialog
        open={true}
        onClose={vi.fn()}
        onResolve={vi.fn()}
        conflictData={mockConflictData}
      />,
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('renders dialog content', () => {
    const { getByTestId } = wrap(
      <ConflictResolutionDialog
        open={true}
        onClose={vi.fn()}
        onResolve={vi.fn()}
        conflictData={mockConflictData}
      />,
    );
    expect(getByTestId('dialog-content')).toBeTruthy();
  });

  it('renders Data Conflict Detected title', () => {
    const { getByText } = wrap(
      <ConflictResolutionDialog
        open={true}
        onClose={vi.fn()}
        onResolve={vi.fn()}
        conflictData={mockConflictData}
      />,
    );
    expect(getByText('Data Conflict Detected')).toBeTruthy();
  });

  it('renders conflict description', () => {
    const { getByText } = wrap(
      <ConflictResolutionDialog
        open={true}
        onClose={vi.fn()}
        onResolve={vi.fn()}
        conflictData={mockConflictData}
      />,
    );
    expect(getByText(/Conflict detected in attendance session/)).toBeTruthy();
  });

  it('renders session info when provided', () => {
    const { getByText } = wrap(
      <ConflictResolutionDialog
        open={true}
        onClose={vi.fn()}
        onResolve={vi.fn()}
        conflictData={mockConflictData}
      />,
    );
    expect(getByText(/Grade 5A/)).toBeTruthy();
  });

  it('renders alert with conflict count', () => {
    const { getByTestId } = wrap(
      <ConflictResolutionDialog
        open={true}
        onClose={vi.fn()}
        onResolve={vi.fn()}
        conflictData={mockConflictData}
      />,
    );
    expect(getByTestId('alert')).toBeTruthy();
  });

  it('renders tabs', () => {
    const { getByTestId } = wrap(
      <ConflictResolutionDialog
        open={true}
        onClose={vi.fn()}
        onResolve={vi.fn()}
        conflictData={mockConflictData}
      />,
    );
    expect(getByTestId('tabs')).toBeTruthy();
  });

  it('renders Compare Changes tab trigger', () => {
    const { getByText } = wrap(
      <ConflictResolutionDialog
        open={true}
        onClose={vi.fn()}
        onResolve={vi.fn()}
        conflictData={mockConflictData}
      />,
    );
    expect(getByText('Compare Changes')).toBeTruthy();
  });

  it('renders Preview Merge tab trigger', () => {
    const { getByText } = wrap(
      <ConflictResolutionDialog
        open={true}
        onClose={vi.fn()}
        onResolve={vi.fn()}
        conflictData={mockConflictData}
      />,
    );
    expect(getByText('Preview Merge')).toBeTruthy();
  });

  it('renders footer action buttons', () => {
    const { getByTestId } = wrap(
      <ConflictResolutionDialog
        open={true}
        onClose={vi.fn()}
        onResolve={vi.fn()}
        conflictData={mockConflictData}
      />,
    );
    expect(getByTestId('dialog-footer')).toBeTruthy();
  });

  it('renders Keep Server button', () => {
    const { getByText } = wrap(
      <ConflictResolutionDialog
        open={true}
        onClose={vi.fn()}
        onResolve={vi.fn()}
        conflictData={mockConflictData}
      />,
    );
    expect(getByText(/Keep Server/)).toBeTruthy();
  });

  it('renders Keep Mine button', () => {
    const { getByText } = wrap(
      <ConflictResolutionDialog
        open={true}
        onClose={vi.fn()}
        onResolve={vi.fn()}
        conflictData={mockConflictData}
      />,
    );
    expect(getByText(/Keep Mine/)).toBeTruthy();
  });

  it('renders Merge button with record count', () => {
    const { getByText } = wrap(
      <ConflictResolutionDialog
        open={true}
        onClose={vi.fn()}
        onResolve={vi.fn()}
        conflictData={mockConflictData}
      />,
    );
    // Button renders with record count: "Merge (N records)"
    expect(getByText(/Merge \(\d+ records?\)/)).toBeTruthy();
  });

  it('calls onClose when Cancel is clicked', () => {
    const onClose = vi.fn();
    const { getByText } = wrap(
      <ConflictResolutionDialog
        open={true}
        onClose={onClose}
        onResolve={vi.fn()}
        conflictData={mockConflictData}
      />,
    );
    getByText('Cancel').click();
    expect(onClose).toHaveBeenCalled();
  });

  it('calls onResolve with keep-server when Keep Server is clicked', () => {
    const onResolve = vi.fn();
    const { getByText } = wrap(
      <ConflictResolutionDialog
        open={true}
        onClose={vi.fn()}
        onResolve={onResolve}
        conflictData={mockConflictData}
      />,
    );
    getByText(/Keep Server/).click();
    expect(onResolve).toHaveBeenCalledWith('keep-server');
  });

  it('calls onResolve with keep-mine when Keep Mine is clicked', () => {
    const onResolve = vi.fn();
    const { getByText } = wrap(
      <ConflictResolutionDialog
        open={true}
        onClose={vi.fn()}
        onResolve={onResolve}
        conflictData={mockConflictData}
      />,
    );
    getByText(/Keep Mine/).click();
    expect(onResolve).toHaveBeenCalledWith('keep-mine');
  });

  it('passes the complete previewed roster when Merge is clicked', () => {
    const onResolve = vi.fn();
    const conflictData = {
      ...mockConflictData,
      local: [
        {
          student_id: 'stu-1',
          status: 'present' as any,
          remarks: 'local note',
        },
        { student_id: 'stu-2', status: 'absent' as any, remarks: '' },
      ],
      server: [
        {
          student_id: 'stu-1',
          status: 'absent' as any,
          remarks: 'server note',
        },
        {
          student_id: 'stu-3',
          status: 'late' as any,
          remarks: 'server-only note',
        },
      ],
    };
    const { getByText } = wrap(
      <ConflictResolutionDialog
        open={true}
        onClose={vi.fn()}
        onResolve={onResolve}
        conflictData={conflictData}
      />,
    );

    getByText('Merge (3 records)').click();

    expect(onResolve).toHaveBeenCalledWith('merge', [
      {
        student_id: 'stu-1',
        status: 'present',
        remarks: 'local note',
      },
      {
        student_id: 'stu-3',
        status: 'late',
        remarks: 'server-only note',
      },
      { student_id: 'stu-2', status: 'absent', remarks: '' },
    ]);
  });
});
