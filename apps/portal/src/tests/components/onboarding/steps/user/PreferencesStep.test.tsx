import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' }, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/lib/api/notifications', () => ({
  updateNotificationPreferences: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <h2 data-testid="card-title" {...props}>{children}</h2>,
  CardDescription: ({ children, ...props }: any) => <p data-testid="card-description" {...props}>{children}</p>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, type, ...props }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} type={type} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ id, checked, onCheckedChange, ...props }: any) => (
    <input
      type="checkbox"
      data-testid={`switch-${id || 'field'}`}
      id={id}
      checked={checked}
      onChange={(e) => onCheckedChange?.(e.target.checked)}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label data-testid="label" htmlFor={htmlFor} {...props}>{children}</label>,
}));

import { PreferencesStep } from '@/components/onboarding/steps/user/PreferencesStep';
import { updateNotificationPreferences } from '@/lib/api/notifications';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  onNext: vi.fn(),
  onSkip: vi.fn(),
  correlationId: 'corr-test-123',
  stepNumber: 4,
  totalSteps: 6,
};

describe('PreferencesStep', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('renders without crashing', () => {
    const { container } = wrap(<PreferencesStep {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows Notification Preferences title', () => {
    wrap(<PreferencesStep {...defaultProps} />);
    expect(screen.getByText('Notification Preferences')).toBeTruthy();
  });

  it('shows card description about choosing notifications', () => {
    wrap(<PreferencesStep {...defaultProps} />);
    expect(screen.getByText(/Choose how you want to receive notifications/)).toBeTruthy();
  });

  it('renders Email Notifications label', () => {
    wrap(<PreferencesStep {...defaultProps} />);
    expect(screen.getByText('Email Notifications')).toBeTruthy();
  });

  it('renders SMS Notifications label', () => {
    wrap(<PreferencesStep {...defaultProps} />);
    expect(screen.getByText('SMS Notifications')).toBeTruthy();
  });

  it('renders WhatsApp Notifications label', () => {
    wrap(<PreferencesStep {...defaultProps} />);
    expect(screen.getByText('WhatsApp Notifications')).toBeTruthy();
  });

  it('renders Push Notifications label', () => {
    wrap(<PreferencesStep {...defaultProps} />);
    expect(screen.getByText('Push Notifications')).toBeTruthy();
  });

  it('renders Grade Updates label', () => {
    wrap(<PreferencesStep {...defaultProps} />);
    expect(screen.getByText('Grade Updates')).toBeTruthy();
  });

  it('renders Attendance Alerts label', () => {
    wrap(<PreferencesStep {...defaultProps} />);
    expect(screen.getByText('Attendance Alerts')).toBeTruthy();
  });

  it('renders Fee Reminders label', () => {
    wrap(<PreferencesStep {...defaultProps} />);
    expect(screen.getByText('Fee Reminders')).toBeTruthy();
  });

  // Quiet hours has no storage: notification_preferences carries no
  // quiet_hours_* / timezone column (backend/prisma/schema.prisma), the
  // UpdateNotificationPreferencesDto declares no such field, and the global
  // ValidationPipe runs forbidNonWhitelisted — so submitting one 400s the whole
  // save. The switch was removed for that reason; the absence is also locked by
  // src/tests/w002/PreferencesStep.w002.test.tsx. The step offers only toggles
  // that persist, so assert the surviving category section instead.
  it('does not offer the unstorable Quiet Hours control', () => {
    wrap(<PreferencesStep {...defaultProps} />);
    expect(screen.queryByText('Quiet Hours')).toBeNull();
    expect(screen.queryByTestId('switch-quietHours')).toBeNull();
    expect(screen.getByText('What to Notify About')).toBeTruthy();
  });

  it('renders Reduced Motion label', () => {
    wrap(<PreferencesStep {...defaultProps} />);
    expect(screen.getByText('Reduced Motion')).toBeTruthy();
  });

  it('shows Save & Continue button', () => {
    wrap(<PreferencesStep {...defaultProps} />);
    expect(screen.getByText('Save & Continue')).toBeTruthy();
  });

  it('shows Skip for Now button when onSkip is provided', () => {
    wrap(<PreferencesStep {...defaultProps} />);
    expect(screen.getByText('Skip for Now')).toBeTruthy();
  });

  it('does not show Skip button when onSkip is not provided', () => {
    const { onSkip: _, ...propsWithoutSkip } = defaultProps;
    wrap(<PreferencesStep {...propsWithoutSkip} />);
    expect(screen.queryByText('Skip for Now')).toBeNull();
  });

  it('shows Notification Channels section title', () => {
    wrap(<PreferencesStep {...defaultProps} />);
    expect(screen.getByText('Notification Channels')).toBeTruthy();
  });

  it('shows Accessibility section title', () => {
    wrap(<PreferencesStep {...defaultProps} />);
    expect(screen.getByText('Accessibility')).toBeTruthy();
  });

  it('toggling SMS on then submitting sends sms: true (regression: schema key typo)', async () => {
    wrap(<PreferencesStep {...defaultProps} />);

    const smsSwitch = screen.getByTestId('switch-sms') as HTMLInputElement;
    expect(smsSwitch.checked).toBe(false);

    fireEvent.click(smsSwitch);
    expect(smsSwitch.checked).toBe(true);

    fireEvent.click(screen.getByText('Save & Continue'));

    await waitFor(() => {
      expect(updateNotificationPreferences).toHaveBeenCalledTimes(1);
    });
    expect(updateNotificationPreferences).toHaveBeenCalledWith(
      expect.objectContaining({ sms: true }),
    );
  });

  it('leaving SMS off submits sms: false', async () => {
    wrap(<PreferencesStep {...defaultProps} />);

    fireEvent.click(screen.getByText('Save & Continue'));

    await waitFor(() => {
      expect(updateNotificationPreferences).toHaveBeenCalledTimes(1);
    });
    expect(updateNotificationPreferences).toHaveBeenCalledWith(
      expect.objectContaining({ sms: false }),
    );
  });
});
