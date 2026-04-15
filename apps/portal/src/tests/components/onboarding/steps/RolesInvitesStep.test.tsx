/**
 * Tests for RolesInvitesStep component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// ── API mocks ─────────────────────────────────────────────────────────────────
vi.mock('@/lib/api/onboarding-reference', () => ({
  getCurrentUserForOnboarding: vi.fn().mockResolvedValue(null),
  getUserOnboardingContext: vi.fn().mockResolvedValue(null),
  getDepartments: vi.fn().mockResolvedValue([]),
  getClassSections: vi.fn().mockResolvedValue([]),
}));

// ── Production logger mock ────────────────────────────────────────────────────
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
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

vi.mock('@/components/onboarding/steps/hooks/useBulkInvites', () => ({
  useBulkInvites: () => ({
    importedStaff: [],
    selectedUsers: new Set(),
    bulkChannel: 'email',
    setBulkChannel: vi.fn(),
    isSendingBulk: false,
    bulkProgress: 0,
    isLoadingStaff: false,
    toggleUser: vi.fn(),
    toggleSelectAll: vi.fn(),
    sendBulkInvites: vi.fn(),
  }),
}));

// ── Child component mocks ─────────────────────────────────────────────────────
vi.mock('@/components/admin/BulkUserImportDialog', () => ({
  BulkUserImportDialog: ({ open }: { open: boolean }) =>
    open ? React.createElement('div', { 'data-testid': 'bulk-import-dialog' }, 'Bulk Import Dialog') : null,
}));

vi.mock('@/components/onboarding/steps/InviteUserWizard', () => ({
  InviteUserWizard: ({ open }: { open: boolean }) =>
    open ? React.createElement('div', { 'data-testid': 'invite-wizard' }, 'Invite Wizard') : null,
}));

vi.mock('@/components/onboarding/steps/ImportedStaffTable', () => ({
  ImportedStaffTable: () => React.createElement('div', { 'data-testid': 'imported-staff-table' }),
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
  Button: ({ children, onClick, variant, size }: {
    children: React.ReactNode; onClick?: () => void; variant?: string; size?: string;
  }) =>
    React.createElement('button', { onClick, 'data-variant': variant, 'data-size': size }, children),
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant }: { children: React.ReactNode; variant?: string }) =>
    React.createElement('div', { role: 'alert', 'data-variant': variant }, children),
  AlertDescription: ({ children }: { children: React.ReactNode }) => React.createElement('div', {}, children),
}));

import { RolesInvitesStep } from '@/components/onboarding/steps/RolesInvitesStep';

describe('RolesInvitesStep', () => {
  let queryClient: QueryClient;
  const mockOnNext = vi.fn();
  const mockOnSkip = vi.fn();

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
            React.createElement(RolesInvitesStep, {
              onNext: mockOnNext,
              onSkip: mockOnSkip,
              correlationId: 'test-corr-id',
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

  it('renders ImportedStaffTable', () => {
    renderComponent();
    expect(screen.getByTestId('imported-staff-table')).toBeTruthy();
  });

  it('renders Add team member button', () => {
    renderComponent();
    expect(screen.getByText('Add team member')).toBeTruthy();
  });

  it('renders Bulk Import button', () => {
    renderComponent();
    expect(screen.getByText('Bulk Import')).toBeTruthy();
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

  it('opens InviteUserWizard when Add team member is clicked', () => {
    renderComponent();
    expect(screen.queryByTestId('invite-wizard')).toBeNull();
    fireEvent.click(screen.getByText('Add team member'));
    expect(screen.getByTestId('invite-wizard')).toBeTruthy();
  });

  it('opens BulkUserImportDialog when Bulk Import is clicked', () => {
    renderComponent();
    expect(screen.queryByTestId('bulk-import-dialog')).toBeNull();
    fireEvent.click(screen.getByText('Bulk Import'));
    expect(screen.getByTestId('bulk-import-dialog')).toBeTruthy();
  });
});
