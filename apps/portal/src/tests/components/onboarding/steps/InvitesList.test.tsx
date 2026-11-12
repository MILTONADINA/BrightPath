/**
 * Tests for InvitesList component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// ── UI mocks ──────────────────────────────────────────────────────────────────
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, size, ...rest }: {
    children: React.ReactNode; onClick?: () => void; disabled?: boolean; variant?: string; size?: string; [key: string]: unknown;
  }) =>
    React.createElement('button', { onClick, disabled, 'data-variant': variant, 'data-size': size, ...rest }, children),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, variant, ...rest }: { children: React.ReactNode; variant?: string; [key: string]: unknown }) =>
    React.createElement('span', { 'data-testid': 'badge', 'data-variant': variant, ...rest }, children),
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children }: { children: React.ReactNode }) => React.createElement('table', {}, children),
  TableBody: ({ children }: { children: React.ReactNode }) => React.createElement('tbody', {}, children),
  TableCell: ({ children }: { children: React.ReactNode }) => React.createElement('td', {}, children),
  TableHead: ({ children }: { children: React.ReactNode }) => React.createElement('th', {}, children),
  TableHeader: ({ children }: { children: React.ReactNode }) => React.createElement('thead', {}, children),
  TableRow: ({ children }: { children: React.ReactNode }) => React.createElement('tr', {}, children),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant, ...rest }: { children: React.ReactNode; variant?: string; [key: string]: unknown }) =>
    React.createElement('div', { role: 'alert', 'data-variant': variant, ...rest }, children),
  AlertDescription: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
}));

vi.mock('@/lib/constants/roles', () => ({
  USER_ROLES: [
    { value: 'teacher', label: 'Teacher' },
    { value: 'admin', label: 'Admin' },
  ],
}));

import { InvitesList } from '@/components/onboarding/steps/InvitesList';
import type { Invite } from '@/components/onboarding/steps/hooks/useInviteManagement';

const makeInvite = (overrides: Partial<Invite> = {}): Invite => ({
  id: 'invite-1',
  email: 'teacher@school.com',
  role: 'teacher',
  status: 'pending',
  full_name: 'Test Teacher',
  hire_date: new Date('2025-01-15T00:00:00.000Z'),
  ...overrides,
});

describe('InvitesList', () => {
  let queryClient: QueryClient;
  const mockOnRemove = vi.fn();
  const mockOnSend = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
  });

  const renderComponent = (props = {}) =>
    render(
      React.createElement(
        MuiThemeProvider,
        { theme: lightTheme },
        React.createElement(
          QueryClientProvider,
          { client: queryClient },
          React.createElement(
            MemoryRouter,
            null,
            React.createElement(InvitesList, {
              invites: [],
              isSending: false,
              sentCount: 0,
              sendError: null,
              onRemoveInvite: mockOnRemove,
              onSendInvites: mockOnSend,
              ...props,
            }),
          ),
        ),
      ),
    );

  it('renders nothing when invites list is empty', () => {
    const { container } = renderComponent();
    expect(container.firstChild).toBeNull();
  });

  it('renders table with an invite', () => {
    renderComponent({ invites: [makeInvite()] });
    expect(screen.getByText('teacher@school.com')).toBeTruthy();
  });

  it('renders role badge for invite', () => {
    renderComponent({ invites: [makeInvite()] });
    expect(screen.getByText('Teacher')).toBeTruthy();
  });

  it('shows Pending badge for pending invite', () => {
    renderComponent({ invites: [makeInvite({ status: 'pending' })] });
    expect(screen.getByTestId('invite-status-pending')).toBeTruthy();
  });

  it('shows Sent badge for sent invite', () => {
    renderComponent({ invites: [makeInvite({ status: 'sent' })] });
    expect(screen.getByTestId('invite-status-sent')).toBeTruthy();
  });

  it('shows Failed badge for failed invite', () => {
    renderComponent({ invites: [makeInvite({ status: 'failed' })] });
    expect(screen.getByTestId('invite-status-failed')).toBeTruthy();
  });

  it('shows delete button for pending invite', () => {
    renderComponent({ invites: [makeInvite({ status: 'pending' })] });
    expect(screen.getByRole('button', { name: /Remove invitation for/i })).toBeTruthy();
  });

  it('calls onRemoveInvite when delete is clicked', () => {
    renderComponent({ invites: [makeInvite({ status: 'pending' })] });
    fireEvent.click(screen.getByRole('button', { name: /Remove invitation for/i }));
    expect(mockOnRemove).toHaveBeenCalledWith('invite-1');
  });

  it('renders Send All Invites button', () => {
    renderComponent({ invites: [makeInvite()] });
    expect(screen.getByTestId('send-invitations-button')).toBeTruthy();
  });

  it('calls onSendInvites when send button clicked', () => {
    renderComponent({ invites: [makeInvite()] });
    fireEvent.click(screen.getByTestId('send-invitations-button'));
    expect(mockOnSend).toHaveBeenCalledOnce();
  });

  it('disables send button when isSending=true', () => {
    renderComponent({ invites: [makeInvite()], isSending: true });
    expect(screen.getByTestId('send-invitations-button')).toHaveProperty('disabled', true);
  });

  it('shows success alert when sentCount > 0', () => {
    renderComponent({ invites: [makeInvite({ status: 'sent' })], sentCount: 1 });
    expect(screen.getByText(/Successfully provisioned and invited 1 staff member/)).toBeTruthy();
  });

  it('shows error alert when sendError is provided', () => {
    renderComponent({ invites: [makeInvite()], sendError: 'Network error' });
    expect(screen.getByTestId('send-error-alert')).toBeTruthy();
    expect(screen.getByText('Network error')).toBeTruthy();
  });

  it('shows Retry Failed Invites when some failed', () => {
    renderComponent({ invites: [makeInvite({ status: 'failed' })] });
    expect(screen.getByText('Retry Failed Invites')).toBeTruthy();
    expect(screen.getByTestId('send-invitations-button')).toHaveProperty('disabled', false);
  });

  it('does not offer to resend already-successful invitations', () => {
    renderComponent({ invites: [makeInvite({ status: 'sent' })] });
    expect(screen.getByTestId('send-invitations-button')).toHaveProperty('disabled', true);
  });

  it('shows Sending... when isSending', () => {
    renderComponent({ invites: [makeInvite()], isSending: true });
    expect(screen.getByText('Sending...')).toBeTruthy();
  });

  it('renders table headers', () => {
    renderComponent({ invites: [makeInvite()] });
    expect(screen.getByText('Email')).toBeTruthy();
    expect(screen.getByText('Role')).toBeTruthy();
    expect(screen.getByText('Status')).toBeTruthy();
  });
});
