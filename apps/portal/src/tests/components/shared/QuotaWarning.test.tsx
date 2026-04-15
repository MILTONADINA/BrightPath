import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate, useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, variant, ...props }: any) => (
    <div data-testid="alert" data-variant={variant} {...props}>{children}</div>
  ),
  AlertTitle: ({ children }: any) => <div data-testid="alert-title">{children}</div>,
  AlertDescription: ({ children }: any) => <div data-testid="alert-description">{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => (
    <button onClick={onClick} data-testid="button" {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value, ...props }: any) => (
    <div data-testid="progress" data-value={value} {...props} />
  ),
}));

import { QuotaWarning } from '@/components/shared/QuotaWarning';
import type { QuotaStatus } from '@/lib/entitlements/quotaService';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const unlimitedStatus: QuotaStatus = { allowed: true, unlimited: true };
const okStatus: QuotaStatus = { allowed: true, unlimited: false, percentUsed: 50, current: 50, limit: 100, available: 50 };
const warningStatus: QuotaStatus = { allowed: true, unlimited: false, percentUsed: 85, current: 85, limit: 100, available: 15 };
const atLimitStatus: QuotaStatus = { allowed: false, unlimited: false, percentUsed: 100, current: 100, limit: 100, available: 0 };

describe('QuotaWarning', () => {
  it('renders nothing when status is unlimited', () => {
    const { container } = wrap(<QuotaWarning status={unlimitedStatus} counterKey="students" />);
    expect(container.firstChild).toBeNull();
  });

  it('renders nothing when below 80% usage', () => {
    const { container } = wrap(<QuotaWarning status={okStatus} counterKey="students" />);
    expect(container.firstChild).toBeNull();
  });

  it('renders warning alert when at 80%+ usage but not at limit', () => {
    wrap(<QuotaWarning status={warningStatus} counterKey="students" />);
    expect(screen.getByTestId('alert')).toBeTruthy();
  });

  it('shows Approaching Quota Limit title in warning state', () => {
    wrap(<QuotaWarning status={warningStatus} counterKey="students" />);
    expect(screen.getByText('Approaching Quota Limit')).toBeTruthy();
  });

  it('shows percentage in warning message', () => {
    wrap(<QuotaWarning status={warningStatus} counterKey="students" />);
    expect(screen.getByText(/85%/)).toBeTruthy();
  });

  it('renders destructive alert when at limit', () => {
    wrap(<QuotaWarning status={atLimitStatus} counterKey="students" />);
    expect(screen.getByTestId('alert').getAttribute('data-variant')).toBe('destructive');
  });

  it('shows Quota Limit Reached title when at limit', () => {
    wrap(<QuotaWarning status={atLimitStatus} counterKey="students" />);
    expect(screen.getByText('Quota Limit Reached')).toBeTruthy();
  });

  it('shows at limit message', () => {
    wrap(<QuotaWarning status={atLimitStatus} counterKey="students" />);
    expect(screen.getByText(/You've reached your limit for students/)).toBeTruthy();
  });

  it('renders progress bar', () => {
    wrap(<QuotaWarning status={warningStatus} counterKey="students" />);
    expect(screen.getByTestId('progress')).toBeTruthy();
  });

  it('progress bar has correct value', () => {
    wrap(<QuotaWarning status={warningStatus} counterKey="students" />);
    expect(screen.getByTestId('progress').getAttribute('data-value')).toBe('85');
  });

  it('shows current / limit usage text', () => {
    wrap(<QuotaWarning status={warningStatus} counterKey="students" />);
    expect(screen.getByText(/85 \/ 100 used/)).toBeTruthy();
  });

  it('shows available remaining when available is defined', () => {
    wrap(<QuotaWarning status={warningStatus} counterKey="students" />);
    expect(screen.getByText(/15 remaining/)).toBeTruthy();
  });

  it('shows Upgrade Plan button', () => {
    wrap(<QuotaWarning status={warningStatus} counterKey="students" />);
    expect(screen.getByText('Upgrade Plan')).toBeTruthy();
  });

  it('navigates to subscription settings on Upgrade click', () => {
    wrap(<QuotaWarning status={warningStatus} counterKey="students" />);
    fireEvent.click(screen.getByTestId('button'));
    expect(mockNavigate).toHaveBeenCalledWith('/settings/subscription');
  });

  it('uses custom actionLabel when provided', () => {
    wrap(<QuotaWarning status={atLimitStatus} counterKey="student_count" actionLabel="student seats" />);
    expect(screen.getByText(/student seats/)).toBeTruthy();
  });

  it('replaces underscores in counterKey when no actionLabel', () => {
    wrap(<QuotaWarning status={atLimitStatus} counterKey="student_count" />);
    expect(screen.getByText(/student count/)).toBeTruthy();
  });
});
