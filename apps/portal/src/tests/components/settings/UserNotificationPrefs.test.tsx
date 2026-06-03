import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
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

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, htmlFor, ...props }: any) => <label htmlFor={htmlFor} {...props}>{children}</label>,
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: (props: any) => <hr data-testid="separator" {...props} />,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, onCheckedChange, id, ...props }: any) => (
    <input
      type="checkbox"
      id={id}
      checked={checked}
      onChange={(e) => onCheckedChange?.(e.target.checked)}
      data-testid={`switch-${id || 'generic'}`}
      {...props}
    />
  ),
}));

import { UserNotificationPrefs } from '@/components/settings/UserNotificationPrefs';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  emailNotifications: true,
  smsNotifications: false,
  pushNotifications: true,
  marketingEmails: false,
  onChange: vi.fn(),
};

describe('UserNotificationPrefs', () => {
  it('renders the card', () => {
    wrap(<UserNotificationPrefs {...defaultProps} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Notification Preferences title', () => {
    wrap(<UserNotificationPrefs {...defaultProps} />);
    expect(screen.getByText('Notification Preferences')).toBeTruthy();
  });

  it('shows Email Notifications label', () => {
    wrap(<UserNotificationPrefs {...defaultProps} />);
    expect(screen.getByText('Email Notifications')).toBeTruthy();
  });

  it('shows SMS Notifications label', () => {
    wrap(<UserNotificationPrefs {...defaultProps} />);
    expect(screen.getByText('SMS Notifications')).toBeTruthy();
  });

  it('shows Push Notifications label', () => {
    wrap(<UserNotificationPrefs {...defaultProps} />);
    expect(screen.getByText('Push Notifications')).toBeTruthy();
  });

  it('shows Marketing Emails label', () => {
    wrap(<UserNotificationPrefs {...defaultProps} />);
    expect(screen.getByText('Marketing Emails')).toBeTruthy();
  });

  it('renders four switches', () => {
    wrap(<UserNotificationPrefs {...defaultProps} />);
    expect(screen.getAllByRole('checkbox').length).toBe(4);
  });

  it('emailNotifications switch reflects prop', () => {
    wrap(<UserNotificationPrefs {...defaultProps} emailNotifications={true} />);
    const sw = screen.getByTestId('switch-emailNotifications') as HTMLInputElement;
    expect(sw.checked).toBe(true);
  });

  it('smsNotifications switch reflects prop', () => {
    wrap(<UserNotificationPrefs {...defaultProps} smsNotifications={false} />);
    const sw = screen.getByTestId('switch-smsNotifications') as HTMLInputElement;
    expect(sw.checked).toBe(false);
  });

  it('pushNotifications switch reflects prop', () => {
    wrap(<UserNotificationPrefs {...defaultProps} pushNotifications={true} />);
    const sw = screen.getByTestId('switch-pushNotifications') as HTMLInputElement;
    expect(sw.checked).toBe(true);
  });

  it('marketingEmails switch reflects prop', () => {
    wrap(<UserNotificationPrefs {...defaultProps} marketingEmails={false} />);
    const sw = screen.getByTestId('switch-marketingEmails') as HTMLInputElement;
    expect(sw.checked).toBe(false);
  });

  it('calls onChange with emailNotifications when toggled', () => {
    const onChange = vi.fn();
    wrap(<UserNotificationPrefs {...defaultProps} onChange={onChange} />);
    fireEvent.click(screen.getByTestId('switch-emailNotifications'));
    expect(onChange).toHaveBeenCalledWith('emailNotifications', false);
  });

  it('calls onChange with smsNotifications when toggled', () => {
    const onChange = vi.fn();
    wrap(<UserNotificationPrefs {...defaultProps} onChange={onChange} />);
    fireEvent.click(screen.getByTestId('switch-smsNotifications'));
    expect(onChange).toHaveBeenCalledWith('smsNotifications', true);
  });

  it('calls onChange with pushNotifications when toggled', () => {
    const onChange = vi.fn();
    wrap(<UserNotificationPrefs {...defaultProps} onChange={onChange} />);
    fireEvent.click(screen.getByTestId('switch-pushNotifications'));
    expect(onChange).toHaveBeenCalledWith('pushNotifications', false);
  });

  it('calls onChange with marketingEmails when toggled', () => {
    const onChange = vi.fn();
    wrap(<UserNotificationPrefs {...defaultProps} onChange={onChange} />);
    fireEvent.click(screen.getByTestId('switch-marketingEmails'));
    expect(onChange).toHaveBeenCalledWith('marketingEmails', true);
  });

  it('shows email notification description', () => {
    wrap(<UserNotificationPrefs {...defaultProps} />);
    expect(screen.getByText(/Receive notifications via email/)).toBeTruthy();
  });

  it('shows SMS notification description', () => {
    wrap(<UserNotificationPrefs {...defaultProps} />);
    expect(screen.getByText(/Receive notifications via SMS/)).toBeTruthy();
  });

  it('renders separators between items', () => {
    wrap(<UserNotificationPrefs {...defaultProps} />);
    expect(screen.getAllByTestId('separator').length).toBeGreaterThanOrEqual(3);
  });
});
