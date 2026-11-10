/**
 * Tests for PoliciesDefaultsStep component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// ── API mocks ─────────────────────────────────────────────────────────────────
vi.mock('@/lib/api/grades', () => ({
  setupGradingSystems: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/lib/api/onboarding', () => ({
  updateMyOnboardingState: vi.fn().mockResolvedValue({}),
}));

// ── Hook mocks ────────────────────────────────────────────────────────────────
const mockToast = vi.fn();
vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: mockToast }),
}));

// ── Production logger mock ────────────────────────────────────────────────────
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() },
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
  Button: ({ children, onClick, type, disabled, variant }: {
    children: React.ReactNode; onClick?: () => void; type?: string; disabled?: boolean; variant?: string;
  }) =>
    React.createElement('button', { onClick, type, disabled, 'data-variant': variant }, children),
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children }: { children: React.ReactNode }) => React.createElement('div', { 'data-testid': 'tabs' }, children),
  TabsList: ({ children }: { children: React.ReactNode }) => React.createElement('div', { 'data-testid': 'tabs-list' }, children),
  TabsTrigger: ({ children, value }: { children: React.ReactNode; value: string }) =>
    React.createElement('button', { 'data-testid': `tab-${value}` }, children),
  TabsContent: ({ children, value }: { children: React.ReactNode; value: string }) =>
    React.createElement('div', { 'data-testid': `tab-content-${value}` }, children),
}));

// ── Tab panel mocks ────────────────────────────────────────────────────────────
vi.mock('@/components/onboarding/steps/PoliciesTabPanels', () => ({
  GradingTabPanel: () => React.createElement('div', { 'data-testid': 'grading-tab-panel' }, 'Grading Panel'),
  AttendanceTabPanel: () => React.createElement('div', { 'data-testid': 'attendance-tab-panel' }, 'Attendance Panel'),
  FeesTabPanel: () => React.createElement('div', { 'data-testid': 'fees-tab-panel' }, 'Fees Panel'),
  NotificationsTabPanel: () => React.createElement('div', { 'data-testid': 'notifications-tab-panel' }, 'Notifications Panel'),
}));

import { PoliciesDefaultsStep } from '@/components/onboarding/steps/PoliciesDefaultsStep';
import { setupGradingSystems } from '@/lib/api/grades';

describe('PoliciesDefaultsStep', () => {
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
            React.createElement(PoliciesDefaultsStep, {
              onNext: mockOnNext,
              onSkip: mockOnSkip,
              correlationId: 'test-corr-id',
              ...props,
            }),
          ),
        ),
      ),
    );

  it('renders Policies & Defaults title', () => {
    renderComponent();
    expect(screen.getByText('Policies & Defaults')).toBeTruthy();
  });

  it('renders tab triggers for all four tabs', () => {
    renderComponent();
    expect(screen.getByTestId('tab-grading')).toBeTruthy();
    expect(screen.getByTestId('tab-attendance')).toBeTruthy();
    expect(screen.getByTestId('tab-fees')).toBeTruthy();
    expect(screen.getByTestId('tab-notifications')).toBeTruthy();
  });

  it('renders Grading tab panel content', () => {
    renderComponent();
    expect(screen.getByTestId('grading-tab-panel')).toBeTruthy();
  });

  it('marks Attendance policy writing unavailable instead of rendering inert controls', () => {
    renderComponent();
    expect(screen.getByText(/Attendance rules cannot be configured/)).toBeTruthy();
    expect(screen.queryByTestId('attendance-tab-panel')).toBeNull();
  });

  it('keeps fee reminder schedules unavailable and points fee policy writing to Finance › Fee policies', () => {
    renderComponent();
    expect(screen.getByText(/Fee reminder schedules cannot be configured/)).toBeTruthy();
    expect(screen.getByText(/Fee policies are drafted and published from Finance › Fee policies after onboarding/)).toBeTruthy();
    expect(screen.queryByText(/Fee policy writing/)).toBeNull();
    expect(screen.queryByTestId('fees-tab-panel')).toBeNull();
  });

  it('marks notification policy writing unavailable instead of rendering inert controls', () => {
    renderComponent();
    expect(screen.getByText(/Parent notification rules cannot be configured/)).toBeTruthy();
    expect(screen.queryByTestId('notifications-tab-panel')).toBeNull();
  });

  it('renders Save & Continue button', () => {
    renderComponent();
    expect(screen.getByText('Save & Continue')).toBeTruthy();
  });

  it('renders Skip for Now button when onSkip provided', () => {
    renderComponent();
    expect(screen.getByText('Skip for Now')).toBeTruthy();
  });

  it('calls onSkip when Skip for Now clicked', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Skip for Now'));
    expect(mockOnSkip).toHaveBeenCalledWith('Using system defaults');
  });

  it('does not render Skip button when onSkip not provided', () => {
    renderComponent({ onSkip: undefined });
    expect(screen.queryByText('Skip for Now')).toBeNull();
  });

  it('renders description text', () => {
    renderComponent();
    expect(screen.getByText('Configure grading, attendance, fees, and notification policies')).toBeTruthy();
  });

  it('Save button is not disabled initially', () => {
    renderComponent();
    const btn = screen.getByText('Save & Continue');
    expect(btn.hasAttribute('disabled')).toBe(false);
  });

  it('persists only the supported grading-system contract', async () => {
    renderComponent();
    fireEvent.click(screen.getByText('Save & Continue'));

    await waitFor(() => expect(setupGradingSystems).toHaveBeenCalledWith({
      grading_systems: [{
        system_type: 'percentage',
        is_active: true,
        is_default: true,
      }],
    }));
    expect(mockOnNext).toHaveBeenCalledTimes(1);
  });
});
