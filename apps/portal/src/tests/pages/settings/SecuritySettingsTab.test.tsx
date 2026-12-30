import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/hooks/useSessionManagement', () => ({
  useActiveSessions: () => ({ data: [], isLoading: false }),
  useSessionSettings: () => ({ data: {} }),
  useUpdateSessionSettings: () => ({ mutate: vi.fn(), isPending: false }),
  useRevokeSession: () => ({ mutate: vi.fn(), isPending: false }),
  useLogoutAllDevices: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>,
}));

vi.mock('@/components/ui/slider', () => ({
  Slider: ({ disabled, ...props }: any) => (
    <div data-testid="slider" aria-disabled={disabled ? 'true' : 'false'} {...props} />
  ),
}));

import { SecuritySettingsTab } from '@/pages/settings/SecuritySettingsTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultProps = {
  mergedSettings: {
    idle_timeout_minutes: 30,
    absolute_timeout_hours: 24,
    remember_me_days: 30,
    max_concurrent_sessions: 5,
  },
  localSettings: {},
  setLocalSettings: vi.fn(),
  handleSaveSettings: vi.fn(),
  isSaving: false,
  sessionPolicyEnforced: true,
};

describe('SecuritySettingsTab', () => {
  it('shows the merged timeout values and concurrent-session limit to the user', () => {
    wrap(<SecuritySettingsTab {...defaultProps} />);
    expect(screen.getByText('Session Timeouts')).toBeInTheDocument();
    expect(screen.getByText('Advanced Security')).toBeInTheDocument();
    expect(screen.getByText('30 minutes')).toBeInTheDocument();
    expect(screen.getByText('24 hours')).toBeInTheDocument();
    expect(screen.getByText('30 days')).toBeInTheDocument();
    expect(screen.getByTestId('input')).toHaveValue(5);
    expect(screen.queryByText(/not enforced/)).not.toBeInTheDocument();
  });

  it('renders session timeout sliders', () => {
    const { container } = wrap(<SecuritySettingsTab {...defaultProps} />);
    expect(container.querySelectorAll('[data-testid="slider"]').length).toBeGreaterThan(0);
  });

  it('locks controls when the backend reports that session policy is not enforced', () => {
    const { container } = wrap(
      <SecuritySettingsTab {...defaultProps} sessionPolicyEnforced={false} />
    );

    expect(container.textContent).toContain('not enforced');
    expect(container.querySelector('[data-testid="input"]')).toBeDisabled();
    for (const slider of container.querySelectorAll('[data-testid="slider"]')) {
      expect(slider).toHaveAttribute('aria-disabled', 'true');
    }
  });

  it('does not show save/cancel buttons when localSettings is empty', () => {
    const { container } = wrap(<SecuritySettingsTab {...defaultProps} localSettings={{}} />);
    // Save/Cancel only shown when localSettings has keys
    expect(container.querySelectorAll('[data-testid="button"]').length).toBe(0);
  });

  it('shows save/cancel buttons when localSettings has changes', () => {
    const { container } = wrap(
      <SecuritySettingsTab {...defaultProps} localSettings={{ idle_timeout_minutes: 45 }} />
    );
    expect(container.querySelectorAll('[data-testid="button"]').length).toBeGreaterThan(0);
  });

  it('disables Save Changes while saving and calls handleSaveSettings on click when idle', () => {
    const handleSaveSettings = vi.fn();
    const { rerender } = wrap(
      <SecuritySettingsTab
        {...defaultProps}
        handleSaveSettings={handleSaveSettings}
        localSettings={{ idle_timeout_minutes: 45 }}
        isSaving={true}
      />
    );
    expect(screen.getByText('Save Changes')).toBeDisabled();
    expect(screen.getByText('Cancel')).not.toBeDisabled();

    rerender(
      <QueryClientProvider client={qc}><MemoryRouter>
        <SecuritySettingsTab
          {...defaultProps}
          handleSaveSettings={handleSaveSettings}
          localSettings={{ idle_timeout_minutes: 45 }}
          isSaving={false}
        />
      </MemoryRouter></QueryClientProvider>
    );
    const save = screen.getByText('Save Changes');
    expect(save).not.toBeDisabled();
    fireEvent.click(save);
    expect(handleSaveSettings).toHaveBeenCalledTimes(1);
  });
});
