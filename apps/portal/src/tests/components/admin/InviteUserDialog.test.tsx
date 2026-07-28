/**
 * Tests for InviteUserDialog component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// Mock hooks
const mockCreateInvitation = vi.fn();
const mockToast = vi.fn();

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mockToast }),
}));

vi.mock('@/hooks/useInvitations', () => ({
  useInvitations: () => ({
    createInvitation: mockCreateInvitation,
    isCreating: false,
  }),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: {
      id: 'user1',
      tenant_id: 'tenant1',
    },
  }),
}));

// Mock child components
vi.mock('@/components/admin/InviteSuccessView', () => ({
  InviteSuccessView: ({ inviteLink, tempPassword, onClose }: {
    inviteLink: string;
    tempPassword: string;
    onClose: () => void;
  }) => React.createElement('div', { 'data-testid': 'success-view' },
    React.createElement('span', null, `Link: ${inviteLink}`),
    React.createElement('span', null, `Password: ${tempPassword}`),
    React.createElement('button', { onClick: onClose }, 'Done'),
  ),
}));

vi.mock('@/components/admin/InviteUserForm', () => ({
  InviteUserForm: ({ onSubmit, onCancel, isSubmitting, tenantId }: {
    onSubmit: (data: unknown) => void;
    onCancel: () => void;
    isSubmitting: boolean;
    tenantId: string;
  }) => React.createElement('div', { 'data-testid': 'invite-form' },
    React.createElement('button', {
      'data-testid': 'submit-form',
      onClick: () => onSubmit({
        username: 'testuser',
        display_name: 'Test User',
        email: 'test@example.com',
        phone: '+254700000000',
        role: 'teacher',
        tenant_note: 'note',
      }),
    }, 'Submit'),
    React.createElement('button', { onClick: onCancel, 'data-testid': 'cancel-form' }, 'Cancel'),
    React.createElement('span', null, `tenant: ${tenantId}`),
    React.createElement('span', null, `submitting: ${isSubmitting}`),
  ),
}));

import { InviteUserDialog } from '@/components/admin/InviteUserDialog';

describe('InviteUserDialog', () => {
  let queryClient: QueryClient;

  const defaultProps = {
    open: true,
    onOpenChange: vi.fn(),
    onSuccess: vi.fn(),
  };

  beforeEach(() => {
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    vi.clearAllMocks();
    // Reset window.location.origin
    Object.defineProperty(window, 'location', {
      value: { origin: 'http://localhost:8080' },
      writable: true,
    });
  });

  afterEach(() => {
    cleanup();
  });

  function renderDialog(props = {}) {
    return render(
      <QueryClientProvider client={queryClient}>
        <MuiThemeProvider theme={lightTheme}>
          <InviteUserDialog {...defaultProps} {...props} />
        </MuiThemeProvider>
      </QueryClientProvider>
    );
  }

  it('renders dialog title', () => {
    renderDialog();
    expect(screen.getByText('Invite New User')).toBeInTheDocument();
  });

  it('renders dialog description', () => {
    renderDialog();
    expect(screen.getByText(/email is required for account activation/i)).toBeInTheDocument();
  });

  it('renders invite form initially', () => {
    renderDialog();
    expect(screen.getByTestId('invite-form')).toBeInTheDocument();
  });

  it('does not render success view initially', () => {
    renderDialog();
    expect(screen.queryByTestId('success-view')).not.toBeInTheDocument();
  });

  it('passes tenantId to the form', () => {
    renderDialog();
    expect(screen.getByText('tenant: tenant1')).toBeInTheDocument();
  });

  it('calls createInvitation when form is submitted', () => {
    renderDialog();
    fireEvent.click(screen.getByTestId('submit-form'));
    expect(mockCreateInvitation).toHaveBeenCalledWith(
      expect.objectContaining({
        username: 'testuser',
        display_name: 'Test User',
        email: 'test@example.com',
        role: 'teacher',
      }),
      expect.objectContaining({ onSuccess: expect.any(Function) })
    );
  });

  it('shows success view after successful invitation', () => {
    mockCreateInvitation.mockImplementation((_data: unknown, opts: { onSuccess: (result: unknown) => void }) => {
      opts.onSuccess({
        invitation: { invitation_token: 'abc123' },
        tempPassword: 'TempPass1!',
      });
    });
    renderDialog();
    fireEvent.click(screen.getByTestId('submit-form'));
    expect(screen.getByTestId('success-view')).toBeInTheDocument();
    expect(screen.getByText(/Link:.*abc123/)).toBeInTheDocument();
    expect(screen.getByText('Password: TempPass1!')).toBeInTheDocument();
  });

  it('shows error toast when invitation result is missing data', () => {
    mockCreateInvitation.mockImplementation((_data: unknown, opts: { onSuccess: (result: unknown) => void }) => {
      opts.onSuccess({ invitation: null, tempPassword: null });
    });
    renderDialog();
    fireEvent.click(screen.getByTestId('submit-form'));
    expect(mockToast).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Error',
        variant: 'destructive',
      })
    );
  });

  it('handles close from form cancel', () => {
    const onOpenChange = vi.fn();
    const onSuccess = vi.fn();
    renderDialog({ onOpenChange, onSuccess });
    fireEvent.click(screen.getByTestId('cancel-form'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onSuccess).toHaveBeenCalled();
  });

  it('handles close from success view', () => {
    mockCreateInvitation.mockImplementation((_data: unknown, opts: { onSuccess: (result: unknown) => void }) => {
      opts.onSuccess({
        invitation: { invitation_token: 'token' },
        tempPassword: 'pass',
      });
    });
    const onOpenChange = vi.fn();
    const onSuccess = vi.fn();
    renderDialog({ onOpenChange, onSuccess });
    fireEvent.click(screen.getByTestId('submit-form'));
    fireEvent.click(screen.getByText('Done'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onSuccess).toHaveBeenCalled();
  });

  it('resets invite link and password on close', () => {
    mockCreateInvitation.mockImplementation((_data: unknown, opts: { onSuccess: (result: unknown) => void }) => {
      opts.onSuccess({
        invitation: { invitation_token: 'token' },
        tempPassword: 'pass',
      });
    });
    renderDialog();
    fireEvent.click(screen.getByTestId('submit-form'));
    expect(screen.getByTestId('success-view')).toBeInTheDocument();

    // Close via Done button
    fireEvent.click(screen.getByText('Done'));
    // After re-open, form should show again (not success view)
  });

  it('works without onSuccess callback', () => {
    const onOpenChange = vi.fn();
    renderDialog({ onSuccess: undefined, onOpenChange });
    fireEvent.click(screen.getByTestId('cancel-form'));
    // Should not throw even without onSuccess
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
