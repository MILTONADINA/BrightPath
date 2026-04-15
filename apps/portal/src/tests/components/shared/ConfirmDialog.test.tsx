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

vi.mock('@/components/ui/alert-dialog', () => ({
  AlertDialog: ({ children, open, onOpenChange }: any) =>
    open ? <div data-testid="alert-dialog">{children}</div> : null,
  AlertDialogContent: ({ children }: any) => <div data-testid="alert-dialog-content">{children}</div>,
  AlertDialogHeader: ({ children }: any) => <div>{children}</div>,
  AlertDialogTitle: ({ children }: any) => <div data-testid="alert-dialog-title">{children}</div>,
  AlertDialogDescription: ({ children }: any) => <div data-testid="alert-dialog-description">{children}</div>,
  AlertDialogFooter: ({ children }: any) => <div>{children}</div>,
  AlertDialogCancel: ({ children, ...props }: any) => <button data-testid="alert-dialog-cancel" {...props}>{children}</button>,
  AlertDialogAction: ({ children, onClick, sx, ...props }: any) => (
    <button data-testid="alert-dialog-action" onClick={onClick} {...props}>{children}</button>
  ),
}));

import { ConfirmDialog } from '@/components/shared/ConfirmDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  open: true,
  onOpenChange: vi.fn(),
  title: 'Delete Student',
  description: 'Are you sure you want to delete this student?',
  onConfirm: vi.fn(),
};

describe('ConfirmDialog', () => {
  it('does not render when open is false', () => {
    wrap(<ConfirmDialog {...defaultProps} open={false} />);
    expect(screen.queryByTestId('alert-dialog')).toBeNull();
  });

  it('renders when open is true', () => {
    wrap(<ConfirmDialog {...defaultProps} />);
    expect(screen.getByTestId('alert-dialog')).toBeTruthy();
  });

  it('shows the title', () => {
    wrap(<ConfirmDialog {...defaultProps} />);
    expect(screen.getByText('Delete Student')).toBeTruthy();
  });

  it('shows the description', () => {
    wrap(<ConfirmDialog {...defaultProps} />);
    expect(screen.getByText(/Are you sure you want to delete this student/)).toBeTruthy();
  });

  it('shows default confirm text', () => {
    wrap(<ConfirmDialog {...defaultProps} />);
    expect(screen.getByTestId('alert-dialog-action')).toBeTruthy();
    expect(screen.getByText('Confirm')).toBeTruthy();
  });

  it('shows default cancel text', () => {
    wrap(<ConfirmDialog {...defaultProps} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('shows custom confirm text', () => {
    wrap(<ConfirmDialog {...defaultProps} confirmText="Yes, Delete" />);
    expect(screen.getByText('Yes, Delete')).toBeTruthy();
  });

  it('shows custom cancel text', () => {
    wrap(<ConfirmDialog {...defaultProps} cancelText="No, keep it" />);
    expect(screen.getByText('No, keep it')).toBeTruthy();
  });

  it('calls onConfirm when action button clicked', () => {
    const onConfirm = vi.fn();
    wrap(<ConfirmDialog {...defaultProps} onConfirm={onConfirm} />);
    fireEvent.click(screen.getByTestId('alert-dialog-action'));
    expect(onConfirm).toHaveBeenCalled();
  });

  it('renders destructive variant', () => {
    wrap(<ConfirmDialog {...defaultProps} variant="destructive" />);
    expect(screen.getByTestId('alert-dialog-action')).toBeTruthy();
  });

  it('renders default variant', () => {
    wrap(<ConfirmDialog {...defaultProps} variant="default" />);
    expect(screen.getByTestId('alert-dialog-action')).toBeTruthy();
  });

  it('renders cancel button', () => {
    wrap(<ConfirmDialog {...defaultProps} />);
    expect(screen.getByTestId('alert-dialog-cancel')).toBeTruthy();
  });

  it('renders dialog content', () => {
    wrap(<ConfirmDialog {...defaultProps} />);
    expect(screen.getByTestId('alert-dialog-content')).toBeTruthy();
  });

  it('renders title in dialog title element', () => {
    wrap(<ConfirmDialog {...defaultProps} title="Confirm Action" />);
    expect(screen.getByTestId('alert-dialog-title')).toBeTruthy();
    expect(screen.getByText('Confirm Action')).toBeTruthy();
  });

  it('renders description in dialog description element', () => {
    wrap(<ConfirmDialog {...defaultProps} description="This cannot be undone" />);
    expect(screen.getByTestId('alert-dialog-description')).toBeTruthy();
    expect(screen.getByText('This cannot be undone')).toBeTruthy();
  });
});
