import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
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

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

const messaging = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock('@/hooks/useMessaging', () => ({
  useMessaging: () => messaging.current,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, retry }: any) => <button data-testid="preferences-error" onClick={retry}>{title}</button>,
}));

beforeEach(() => {
  messaging.current = {
    optIns: [
      { channel_type: 'sms', opted_in: true },
      { channel_type: 'whatsapp', opted_in: false },
      { channel_type: 'push', opted_in: true },
    ],
    updateOptIn: vi.fn(),
    isUpdating: false,
    optInsError: null,
    refetchOptIns: vi.fn(),
  };
});

vi.mock('@/components/ui/card', () => ({
  Card: ({ children }: any) => <div data-testid="card">{children}</div>,
  CardContent: ({ children }: any) => <div>{children}</div>,
  CardDescription: ({ children }: any) => <p>{children}</p>,
  CardHeader: ({ children }: any) => <div>{children}</div>,
  CardTitle: ({ children }: any) => <h2>{children}</h2>,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ id, checked, onCheckedChange, disabled }: any) => (
    <input
      data-testid={`switch-${id}`}
      type="checkbox"
      checked={checked}
      onChange={(e) => onCheckedChange?.(e.target.checked)}
      disabled={disabled}
      id={id}
    />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor }: any) => <label htmlFor={htmlFor}>{children}</label>,
}));

import { MessageOptInSettings } from '@/components/messaging/MessageOptInSettings';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('MessageOptInSettings', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<MessageOptInSettings />);
    expect(container).toBeTruthy();
  });

  it('renders Messaging Preferences title', () => {
    wrap(<MessageOptInSettings />);
    expect(screen.getByText('Messaging Preferences')).toBeTruthy();
  });

  it('renders card description', () => {
    wrap(<MessageOptInSettings />);
    expect(screen.getByText(/how you.*d like to receive notifications/i)).toBeTruthy();
  });

  it('renders SMS Messages label', () => {
    wrap(<MessageOptInSettings />);
    expect(screen.getByText('SMS Messages')).toBeTruthy();
  });

  it('renders WhatsApp label', () => {
    wrap(<MessageOptInSettings />);
    expect(screen.getByText('WhatsApp')).toBeTruthy();
  });

  it('renders Push Notifications label', () => {
    wrap(<MessageOptInSettings />);
    expect(screen.getByText('Push Notifications')).toBeTruthy();
  });

  it('renders sms switch', () => {
    wrap(<MessageOptInSettings />);
    expect(screen.getByTestId('switch-sms')).toBeTruthy();
  });

  it('renders whatsapp switch', () => {
    wrap(<MessageOptInSettings />);
    expect(screen.getByTestId('switch-whatsapp')).toBeTruthy();
  });

  it('renders push switch', () => {
    wrap(<MessageOptInSettings />);
    expect(screen.getByTestId('switch-push')).toBeTruthy();
  });

  it('sms switch reflects opted_in=true', () => {
    wrap(<MessageOptInSettings />);
    const sw = screen.getByTestId('switch-sms') as HTMLInputElement;
    expect(sw.checked).toBe(true);
  });

  it('whatsapp switch reflects opted_in=false', () => {
    wrap(<MessageOptInSettings />);
    const sw = screen.getByTestId('switch-whatsapp') as HTMLInputElement;
    expect(sw.checked).toBe(false);
  });

  it('push switch reflects opted_in=true', () => {
    wrap(<MessageOptInSettings />);
    const sw = screen.getByTestId('switch-push') as HTMLInputElement;
    expect(sw.checked).toBe(true);
  });

  it('renders tip text', () => {
    wrap(<MessageOptInSettings />);
    expect(screen.getByText(/at least one notification method/i)).toBeTruthy();
  });

  it('switches are not disabled when isUpdating=false', () => {
    wrap(<MessageOptInSettings />);
    const sw = screen.getByTestId('switch-sms') as HTMLInputElement;
    expect(sw.disabled).toBe(false);
  });

  it('renders all three channel descriptions', () => {
    wrap(<MessageOptInSettings />);
    expect(screen.getByText(/Receive text messages/)).toBeTruthy();
    expect(screen.getByText(/Get notifications via WhatsApp/)).toBeTruthy();
    expect(screen.getByText(/push notifications on your device/)).toBeTruthy();
  });

  it('renders a retryable error instead of unchecked consent switches when the read fails', () => {
    const refetch = vi.fn();
    messaging.current = { ...messaging.current, optInsError: new Error('offline'), refetchOptIns: refetch };
    wrap(<MessageOptInSettings />);
    expect(screen.getByTestId('preferences-error')).toHaveTextContent('Failed to load messaging preferences');
    expect(screen.queryByTestId('switch-sms')).toBeNull();
  });
});
