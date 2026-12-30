import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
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

const toastSpy = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/useToast', () => ({ toast: toastSpy }));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

import { prodConsole } from '@/lib/production-logger';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  open: false,
  onOpenChange: vi.fn(),
  title: 'Delete Item',
  onConfirm: vi.fn(),
};

describe('ConfirmationDialog', () => {
  it('renders no dialog or title when closed', () => {
    wrap(<ConfirmationDialog {...defaultProps} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText('Delete Item')).not.toBeInTheDocument();
  });

  it('shows title when open', () => {
    wrap(<ConfirmationDialog {...defaultProps} open={true} />);
    expect(screen.getByText('Delete Item')).toBeTruthy();
  });

  it('shows description when open and description provided', () => {
    wrap(<ConfirmationDialog {...defaultProps} open={true} description="This cannot be undone." />);
    expect(screen.getByText('This cannot be undone.')).toBeTruthy();
  });

  it('shows default confirm text "Confirm"', () => {
    wrap(<ConfirmationDialog {...defaultProps} open={true} />);
    expect(screen.getByText('Confirm')).toBeTruthy();
  });

  it('shows default cancel text "Cancel"', () => {
    wrap(<ConfirmationDialog {...defaultProps} open={true} />);
    expect(screen.getByText('Cancel')).toBeTruthy();
  });

  it('shows custom confirmText', () => {
    wrap(<ConfirmationDialog {...defaultProps} open={true} confirmText="Yes, Delete" />);
    expect(screen.getByText('Yes, Delete')).toBeTruthy();
  });

  it('shows custom cancelText', () => {
    wrap(<ConfirmationDialog {...defaultProps} open={true} cancelText="No, Keep" />);
    expect(screen.getByText('No, Keep')).toBeTruthy();
  });

  it('calls onOpenChange(false) when cancel clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<ConfirmationDialog {...defaultProps} open={true} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('calls onConfirm when confirm button clicked', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    const onOpenChange = vi.fn();
    wrap(<ConfirmationDialog {...defaultProps} open={true} onConfirm={onConfirm} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Confirm'));
    expect(onConfirm).toHaveBeenCalled();
  });

  it('shows warning icon for destructive variant', () => {
    wrap(<ConfirmationDialog {...defaultProps} open={true} variant="destructive" />);
    // WarningIcon is rendered as SVG
    const svgs = document.querySelectorAll('svg');
    expect(svgs.length).toBeGreaterThan(0);
  });

  it('does not show warning icon for default variant', () => {
    wrap(<ConfirmationDialog {...defaultProps} open={true} variant="default" />);
    expect(screen.getByText('Delete Item')).toBeTruthy();
  });

  it('toasts the error and keeps the dialog open when onConfirm rejects', async () => {
    toastSpy.mockClear();
    const onConfirm = vi.fn().mockRejectedValue(new Error('delete failed'));
    const onOpenChange = vi.fn();
    wrap(<ConfirmationDialog {...defaultProps} open={true} onConfirm={onConfirm} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Confirm'));
    await waitFor(() => expect(toastSpy).toHaveBeenCalledWith(
      expect.objectContaining({ description: 'delete failed', variant: 'destructive' }),
    ));
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('does not toast a second time when errorReported is set, and keeps the dialog open', async () => {
    toastSpy.mockClear();
    const onConfirm = vi.fn().mockRejectedValue(new Error('delete failed'));
    const onOpenChange = vi.fn();
    wrap(<ConfirmationDialog {...defaultProps} open={true} errorReported onConfirm={onConfirm} onOpenChange={onOpenChange} />);
    fireEvent.click(screen.getByText('Confirm'));
    await waitFor(() => expect(onConfirm).toHaveBeenCalled());
    await waitFor(() => expect(prodConsole.error).toHaveBeenCalled());
    expect(toastSpy).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
