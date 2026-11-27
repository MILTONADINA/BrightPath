/**
 * Tests for OnboardingSuccessStep component
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider as MuiThemeProvider } from '@mui/material/styles';
import { lightTheme } from '@/theme/muiTheme';

// ── Router mock ───────────────────────────────────────────────────────────────
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>();
  return { ...actual, useNavigate: () => mockNavigate };
});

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
  Button: ({ children, onClick, size }: { children: React.ReactNode; onClick?: () => void; size?: string }) =>
    React.createElement('button', { onClick, 'data-size': size }, children),
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, onCheckedChange, id }: { checked: boolean; onCheckedChange: (v: boolean) => void; id?: string }) =>
    React.createElement('input', {
      type: 'checkbox',
      id,
      checked,
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => onCheckedChange(e.target.checked),
      'data-testid': 'demo-switch',
    }),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) =>
    React.createElement('label', { htmlFor }, children),
}));

vi.mock('@/components/onboarding/FeatureTour', () => ({
  FeatureTour: ({ onComplete }: { onComplete: () => void }) =>
    React.createElement('div', { 'data-testid': 'feature-tour' },
      React.createElement('button', { onClick: onComplete }, 'Complete Tour'),
    ),
}));

import { OnboardingSuccessStep } from '@/components/onboarding/steps/OnboardingSuccessStep';

describe('OnboardingSuccessStep', () => {
  let queryClient: QueryClient;
  const mockOnNext = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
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
            React.createElement(OnboardingSuccessStep, {
              onNext: mockOnNext,
              correlationId: 'test-corr-id',
              stepNumber: 1,
              totalSteps: 1,
              ...props,
            }),
          ),
        ),
      ),
    );

  it('renders Setup Complete! heading', () => {
    renderComponent();
    expect(screen.getByText('Setup Complete!')).toBeTruthy();
  });

  it('renders success description', () => {
    renderComponent();
    expect(screen.getByText('Your school management system is ready to use')).toBeTruthy();
  });

  it('renders Organization status', () => {
    renderComponent();
    expect(screen.getByText('Organization')).toBeTruthy();
  });

  it('renders Integrations status', () => {
    renderComponent();
    expect(screen.getByText('Integrations')).toBeTruthy();
  });

  it('renders Policies status', () => {
    renderComponent();
    expect(screen.getByText('Policies')).toBeTruthy();
  });

  it('does not render an inert Demo Data section', () => {
    renderComponent();
    expect(screen.queryByText('Demo Data (Optional)')).toBeNull();
  });

  it('does not offer a fake Enable Demo Data toggle', () => {
    renderComponent();
    expect(screen.queryByText('Enable Demo Data')).toBeNull();
  });

  it('renders Take Guided Tour button', () => {
    renderComponent();
    expect(screen.getByText('Take Guided Tour')).toBeTruthy();
  });

  it('renders Go to Dashboard button', () => {
    renderComponent();
    expect(screen.getByText('Go to Dashboard')).toBeTruthy();
  });

  it('does not show FeatureTour initially', () => {
    renderComponent();
    expect(screen.queryByTestId('feature-tour')).toBeNull();
  });

  it('shows FeatureTour when Take Guided Tour is clicked', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Take Guided Tour'));
    expect(screen.getByTestId('feature-tour')).toBeTruthy();
  });

  it('calls onNext when Go to Dashboard is clicked', async () => {
    renderComponent();
    fireEvent.click(screen.getByText('Go to Dashboard'));
    expect(mockOnNext).toHaveBeenCalledOnce();
  });

  it('renders next steps list', () => {
    renderComponent();
    expect(screen.getByText('Next Steps:')).toBeTruthy();
  });

  it('states that the organisation starts empty', () => {
    renderComponent();
    expect(screen.getByText(/no sample records will be created/i)).toBeTruthy();
  });

  it('navigates to dashboard when onNext is not provided', async () => {
    renderComponent({ onNext: undefined });
    fireEvent.click(screen.getByText('Go to Dashboard'));
    expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
  });
});
