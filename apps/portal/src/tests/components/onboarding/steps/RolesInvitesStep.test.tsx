/**
 * Tests for RolesInvitesStep component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// ── API mocks ─────────────────────────────────────────────────────────────────
vi.mock('@/lib/api/onboarding-reference', () => ({
  getDepartments: vi.fn().mockResolvedValue([]),
}));

// ── Production logger mock ────────────────────────────────────────────────────
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
}));

let mockRoles = ['admin'];
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    roles: mockRoles.map((role) => ({ role })),
    hasRole: (role: string) => mockRoles.includes(role),
  }),
}));

// ── Hook mocks ────────────────────────────────────────────────────────────────
const mockSendInvites = vi.fn();
vi.mock('@/components/onboarding/steps/hooks/useInviteManagement', () => ({
  useInviteManagement: () => ({
    invites: [],
    isSending: false,
    sentCount: 0,
    sendError: null,
    addInviteFromWizard: vi.fn(),
    removeInvite: vi.fn(),
    sendInvites: mockSendInvites,
  }),
}));

// ── Child component mocks ─────────────────────────────────────────────────────
vi.mock('@/components/onboarding/steps/InviteUserWizard', () => ({
  InviteUserWizard: ({ open }: { open: boolean }) =>
    open ? React.createElement('div', { 'data-testid': 'invite-wizard' }, 'Invite Wizard') : null,
}));

vi.mock('@/components/onboarding/steps/InvitesList', () => ({
  InvitesList: () => React.createElement('div', { 'data-testid': 'invites-list' }),
}));

// ── UI mocks ──────────────────────────────────────────────────────────────────
vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: { children: React.ReactNode }) => React.createElement('div', { 'data-testid': 'card' }, children),
  CardContent: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  CardDescription: ({ children }: { children: React.ReactNode }) => React.createElement('p', {}, children),
  CardHeader: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
  CardTitle: ({ children }: { children: React.ReactNode }) => React.createElement('h3', {}, children),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, variant, size, disabled }: {
    children: React.ReactNode; onClick?: () => void; variant?: string; size?: string; disabled?: boolean;
  }) =>
    React.createElement('button', { onClick, disabled, 'data-variant': variant, 'data-size': size }, children),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant }: { children: React.ReactNode; variant?: string }) =>
    React.createElement('div', { role: 'alert', 'data-variant': variant }, children),
  AlertDescription: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
}));

import { RolesInvitesStep } from '@/components/onboarding/steps/RolesInvitesStep';
import { getDepartments } from '@/lib/api/onboarding-reference';

describe('RolesInvitesStep', () => {
  let queryClient: QueryClient;
  const mockOnNext = vi.fn();
  const mockOnSkip = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getDepartments).mockResolvedValue([]);
    mockRoles = ['admin'];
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
            React.createElement(RolesInvitesStep, {
              onNext: mockOnNext,
              onSkip: mockOnSkip,
              correlationId: 'test-corr-id',
              stepNumber: 1,
              totalSteps: 1,
              ...props,
            }),
          ),
        ),
      ),
    );

  it('renders Invite Team Members heading', () => {
    renderComponent();
    expect(screen.getByText('Invite Team Members')).toBeTruthy();
  });

  it('renders Add staff member button', () => {
    renderComponent();
    expect(screen.getByText('Add staff member')).toBeTruthy();
  });

  it('does not expose the unavailable credential-generating bulk importer', () => {
    renderComponent();
    expect(screen.queryByText('Bulk Import')).toBeNull();
    expect(screen.queryByText(/Email .* Invitations/)).toBeNull();
  });

  it('renders InvitesList component', () => {
    renderComponent();
    expect(screen.getByTestId('invites-list')).toBeTruthy();
  });

  it('renders Continue button', () => {
    renderComponent();
    expect(screen.getByText('Continue')).toBeTruthy();
  });

  it('renders Skip for Now button when onSkip provided', () => {
    renderComponent();
    expect(screen.getByText('Skip for Now')).toBeTruthy();
  });

  it('calls onNext when Continue is clicked', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Continue'));
    expect(mockOnNext).toHaveBeenCalledOnce();
  });

  it('calls onSkip when Skip for Now is clicked', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Skip for Now'));
    expect(mockOnSkip).toHaveBeenCalledWith('Will invite manually');
  });

  it('does not render Skip button when onSkip not provided', () => {
    renderComponent({ onSkip: undefined });
    expect(screen.queryByText('Skip for Now')).toBeNull();
  });

  it('opens InviteUserWizard only after departments are authoritatively loaded', async () => {
    renderComponent();
    expect(screen.queryByTestId('invite-wizard')).toBeNull();
    await waitFor(() => expect(screen.getByText('Add staff member')).not.toHaveProperty('disabled', true));
    fireEvent.click(screen.getByText('Add staff member'));
    expect(await screen.findByTestId('invite-wizard')).toBeTruthy();
  });

  it('fails closed with retry when department reference data rejects', async () => {
    vi.mocked(getDepartments).mockRejectedValueOnce(new Error('directory offline'));
    renderComponent();

    expect(await screen.findByText(/Departments could not be loaded/)).toBeTruthy();
    expect(screen.getByText('Add staff member')).toHaveProperty('disabled', true);
    expect(screen.queryByTestId('invite-wizard')).toBeNull();

    vi.mocked(getDepartments).mockResolvedValueOnce([{ id: 'd1', name: 'Science' }]);
    fireEvent.click(screen.getByText('Retry departments'));
    await waitFor(() => expect(screen.getByText('Add staff member')).not.toHaveProperty('disabled', true));
  });

  it('defers provisioning for organization owners until a supported owner endpoint exists', () => {
    mockRoles = ['owner'];

    renderComponent();

    expect(screen.getByText(/available to a school administrator after setup/i)).toBeTruthy();
    expect(screen.queryByText('Add staff member')).toBeNull();
    expect(screen.queryByTestId('invite-wizard')).toBeNull();
  });

});
