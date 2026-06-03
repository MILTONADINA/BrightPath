import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  CardTitle: ({ children }: { children: React.ReactNode }) => <h2>{children}</h2>,
  CardDescription: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, size }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean; variant?: string; size?: string }) => (
    <button onClick={onClick} disabled={disabled} data-variant={variant} data-size={size}>{children}</button>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant }: { children: React.ReactNode; variant?: string }) => (
    <span data-testid="badge" data-variant={variant}>{children}</span>
  ),
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: { children: React.ReactNode }) => <table data-testid="table">{children}</table>,
  TableBody: ({ children }: { children: React.ReactNode }) => <tbody>{children}</tbody>,
  TableCell: ({ children }: { children: React.ReactNode }) => <td>{children}</td>,
  TableHead: ({ children }: { children: React.ReactNode }) => <th>{children}</th>,
  TableHeader: ({ children }: { children: React.ReactNode }) => <thead>{children}</thead>,
  TableRow: ({ children }: { children: React.ReactNode }) => <tr>{children}</tr>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: { children: React.ReactNode }) => <div data-testid="alert">{children}</div>,
  AlertDescription: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({
    checked,
    onCheckedChange,
  }: {
    checked?: boolean;
    onCheckedChange?: () => void;
  }) => (
    <input
      data-testid="checkbox"
      type="checkbox"
      checked={checked}
      onChange={onCheckedChange}
    />
  ),
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value }: { value: number }) => (
    <div data-testid="progress" data-value={value} role="progressbar" />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) => (
    <label htmlFor={htmlFor}>{children}</label>
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: { children: React.ReactNode; value: string; onValueChange: (v: string) => void }) => (
    <div data-testid="select" data-value={value}>{children}</div>
  ),
  SelectTrigger: ({ children, id }: { children: React.ReactNode; id?: string }) => (
    <button data-testid="select-trigger" id={id}>{children}</button>
  ),
  SelectValue: () => <span data-testid="select-value" />,
  SelectContent: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="select-content">{children}</div>
  ),
  SelectItem: ({ children, value }: { children: React.ReactNode; value: string }) => (
    <div data-testid={`channel-${value}`} data-value={value}>{children}</div>
  ),
}));

import { ImportedStaffTable } from '@/components/onboarding/steps/ImportedStaffTable';
import type { ImportedUser } from '@/components/onboarding/steps/hooks/useBulkInvites';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockStaff: ImportedUser[] = [
  { id: 'u1', full_name: 'Alice Johnson', email: 'alice@school.com', phone: '+254712345678', role: 'teacher', created_at: '2024-01-01' },
  { id: 'u2', full_name: 'Bob Smith', email: 'bob@school.com', phone: null, role: 'admin', created_at: '2024-01-01' },
];

const defaultProps = {
  importedStaff: mockStaff,
  selectedUsers: new Set<string>(),
  bulkChannel: 'email' as const,
  setBulkChannel: vi.fn(),
  isSendingBulk: false,
  bulkProgress: 0,
  isLoadingStaff: false,
  toggleUser: vi.fn(),
  toggleSelectAll: vi.fn(),
  sendBulkInvites: vi.fn(),
};

describe('ImportedStaffTable', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('renders null when importedStaff is empty', () => {
    const { container } = wrap(
      <ImportedStaffTable {...defaultProps} importedStaff={[]} />
    );
    expect(container.firstChild).toBeNull();
  });

  it('shows loading spinner when isLoadingStaff is true', () => {
    wrap(<ImportedStaffTable {...defaultProps} isLoadingStaff={true} />);
    expect(screen.getByText(/Loading imported staff/)).toBeTruthy();
  });

  it('renders without crashing with staff data', () => {
    const { container } = wrap(<ImportedStaffTable {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows Imported Staff Pending Invitations title', () => {
    wrap(<ImportedStaffTable {...defaultProps} />);
    expect(screen.getByText('Imported Staff Pending Invitations')).toBeTruthy();
  });

  it('shows number of imported staff in description', () => {
    wrap(<ImportedStaffTable {...defaultProps} />);
    expect(screen.getByText(/2 staff members imported/)).toBeTruthy();
  });

  it('renders the staff table', () => {
    wrap(<ImportedStaffTable {...defaultProps} />);
    expect(screen.getByTestId('table')).toBeTruthy();
  });

  it('shows staff member names', () => {
    wrap(<ImportedStaffTable {...defaultProps} />);
    expect(screen.getByText('Alice Johnson')).toBeTruthy();
    expect(screen.getByText('Bob Smith')).toBeTruthy();
  });

  it('shows staff member emails', () => {
    wrap(<ImportedStaffTable {...defaultProps} />);
    expect(screen.getByText('alice@school.com')).toBeTruthy();
    expect(screen.getByText('bob@school.com')).toBeTruthy();
  });

  it('shows dash for null phone numbers', () => {
    wrap(<ImportedStaffTable {...defaultProps} />);
    expect(screen.getByText('-')).toBeTruthy();
  });

  it('shows role badges for each staff member', () => {
    wrap(<ImportedStaffTable {...defaultProps} />);
    const badges = screen.getAllByTestId('badge');
    expect(badges.length).toBeGreaterThanOrEqual(2);
  });

  it('shows Select All button', () => {
    wrap(<ImportedStaffTable {...defaultProps} />);
    expect(screen.getByText('Select All')).toBeTruthy();
  });

  it('shows Deselect All when all staff selected', () => {
    wrap(
      <ImportedStaffTable
        {...defaultProps}
        selectedUsers={new Set(['u1', 'u2'])}
      />
    );
    expect(screen.getByText('Deselect All')).toBeTruthy();
  });

  it('shows selected count', () => {
    wrap(<ImportedStaffTable {...defaultProps} selectedUsers={new Set(['u1'])} />);
    expect(screen.getByText('1 selected')).toBeTruthy();
  });

  it('calls toggleSelectAll when Select All is clicked', () => {
    const toggleSelectAll = vi.fn();
    wrap(<ImportedStaffTable {...defaultProps} toggleSelectAll={toggleSelectAll} />);
    fireEvent.click(screen.getByText('Select All'));
    expect(toggleSelectAll).toHaveBeenCalled();
  });

  it('calls sendBulkInvites when send button is clicked', () => {
    const sendBulkInvites = vi.fn();
    wrap(
      <ImportedStaffTable
        {...defaultProps}
        selectedUsers={new Set(['u1'])}
        sendBulkInvites={sendBulkInvites}
      />
    );
    fireEvent.click(screen.getByText(/Send 1 Invitations/));
    expect(sendBulkInvites).toHaveBeenCalled();
  });

  it('disables Send button when no users selected', () => {
    wrap(<ImportedStaffTable {...defaultProps} selectedUsers={new Set()} />);
    const sendBtn = screen.getByText(/Send 0 Invitations/).closest('button');
    expect(sendBtn?.disabled).toBe(true);
  });

  it('shows progress bar when sending', () => {
    wrap(
      <ImportedStaffTable
        {...defaultProps}
        isSendingBulk={true}
        bulkProgress={50}
        selectedUsers={new Set(['u1'])}
      />
    );
    expect(screen.getByTestId('progress')).toBeTruthy();
    expect(screen.getByText(/50%/)).toBeTruthy();
  });

  it('shows Invitation Channel select', () => {
    wrap(<ImportedStaffTable {...defaultProps} />);
    expect(screen.getByText('Invitation Channel')).toBeTruthy();
  });

  it('shows alert about Step 6 import', () => {
    wrap(<ImportedStaffTable {...defaultProps} />);
    expect(screen.getByText(/imported in Step 6/)).toBeTruthy();
  });
});
