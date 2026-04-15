import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/offline/offlineQueue', () => ({}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogDescription: ({ children }: any) => <p>{children}</p>,
  DialogFooter: ({ children }: any) => <div data-testid="dialog-footer">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <h2>{children}</h2>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} data-variant={variant}>
      {children}
    </button>
  ),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <p>{children}</p>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <h3>{children}</h3>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div data-testid="alert">{children}</div>,
  AlertDescription: ({ children }: any) => <div>{children}</div>,
}));

import { ConflictResolutionDialog } from '@/components/offline/ConflictResolutionDialog';
import type { QueuedOperation } from '@/lib/offline/offlineQueue';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const mockOperation: QueuedOperation = {
  id: 'op1',
  type: 'update',
  table: 'student_grades',
  data: { grade: 85, student_id: 's1' },
  timestamp: new Date('2025-01-15T10:00:00Z').getTime(),
  retries: 0,
  status: 'conflicted',
};

const defaultProps = {
  operation: mockOperation,
  serverData: { grade: 90, student_id: 's1' },
  onResolve: vi.fn().mockResolvedValue(undefined),
  onCancel: vi.fn(),
};

describe('ConflictResolutionDialog', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<ConflictResolutionDialog {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('renders dialog title', () => {
    wrap(<ConflictResolutionDialog {...defaultProps} />);
    expect(screen.getByText('Data Conflict Detected')).toBeTruthy();
  });

  it('renders entity type in description', () => {
    wrap(<ConflictResolutionDialog {...defaultProps} />);
    const matches = screen.getAllByText(/student_grades/);
    expect(matches.length).toBeGreaterThan(0);
  });

  it('renders operation alert', () => {
    wrap(<ConflictResolutionDialog {...defaultProps} />);
    expect(screen.getByTestId('alert')).toBeTruthy();
  });

  it('shows Updating operation type', () => {
    wrap(<ConflictResolutionDialog {...defaultProps} />);
    expect(screen.getByText(/Updating/)).toBeTruthy();
  });

  it('renders Your Version card', () => {
    wrap(<ConflictResolutionDialog {...defaultProps} />);
    expect(screen.getByText('Your Version (Offline)')).toBeTruthy();
  });

  it('renders Server Version card', () => {
    wrap(<ConflictResolutionDialog {...defaultProps} />);
    expect(screen.getByText('Server Version (Current)')).toBeTruthy();
  });

  it('renders Use My Version button', () => {
    wrap(<ConflictResolutionDialog {...defaultProps} />);
    expect(screen.getByText('Use My Version')).toBeTruthy();
  });

  it('renders Use Server Version button', () => {
    wrap(<ConflictResolutionDialog {...defaultProps} />);
    expect(screen.getByText('Use Server Version')).toBeTruthy();
  });

  it('renders Merge Changes button for update type', () => {
    wrap(<ConflictResolutionDialog {...defaultProps} />);
    expect(screen.getByText('Merge Changes')).toBeTruthy();
  });

  it('does not render Merge for create type', () => {
    const createOp = { ...mockOperation, type: 'create' as const };
    wrap(<ConflictResolutionDialog {...defaultProps} operation={createOp} />);
    expect(screen.queryByText('Merge Changes')).toBeNull();
  });

  it('calls onResolve with client when clicking Use My Version', () => {
    const onResolve = vi.fn().mockResolvedValue(undefined);
    wrap(<ConflictResolutionDialog {...defaultProps} onResolve={onResolve} />);
    fireEvent.click(screen.getByText('Use My Version'));
    expect(onResolve).toHaveBeenCalledWith('client');
  });

  it('calls onResolve with server when clicking Use Server Version', () => {
    const onResolve = vi.fn().mockResolvedValue(undefined);
    wrap(<ConflictResolutionDialog {...defaultProps} onResolve={onResolve} />);
    fireEvent.click(screen.getByText('Use Server Version'));
    expect(onResolve).toHaveBeenCalledWith('server');
  });

  it('renders Cancel button when onCancel provided', () => {
    wrap(<ConflictResolutionDialog {...defaultProps} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('calls onCancel when Cancel clicked', () => {
    const onCancel = vi.fn();
    wrap(<ConflictResolutionDialog {...defaultProps} onCancel={onCancel} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onCancel).toHaveBeenCalled();
  });
});
