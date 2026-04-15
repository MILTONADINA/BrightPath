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
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>,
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

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <div data-testid="select" data-value={value}>
      <select value={value} onChange={(e) => onValueChange?.(e.target.value)}>{children}</select>
    </div>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: ({ children, id }: any) => <div id={id}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

import { PrivacySettings, SecurityAlertSettings } from '@/components/settings/PrivacyAndAlertSettings';
import type { PrivacyAlertState } from '@/components/settings/PrivacyAndAlertSettings';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultSettings: PrivacyAlertState = {
  profileVisibility: 'private',
  dataSharing: false,
  analyticsTracking: true,
  loginAlerts: true,
  passwordChangeAlerts: false,
  securityAlerts: true,
};

describe('PrivacySettings (PrivacyAndAlertSettings)', () => {
  it('renders the card', () => {
    wrap(<PrivacySettings settings={defaultSettings} onChange={vi.fn()} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Privacy Settings title', () => {
    wrap(<PrivacySettings settings={defaultSettings} onChange={vi.fn()} />);
    expect(screen.getByText('Privacy Settings')).toBeTruthy();
  });

  it('shows Profile Visibility label', () => {
    wrap(<PrivacySettings settings={defaultSettings} onChange={vi.fn()} />);
    expect(screen.getByText('Profile Visibility')).toBeTruthy();
  });

  it('renders the profile visibility select', () => {
    wrap(<PrivacySettings settings={defaultSettings} onChange={vi.fn()} />);
    const select = screen.getByTestId('select');
    expect(select).toBeTruthy();
  });

  it('shows current profileVisibility value in select', () => {
    wrap(<PrivacySettings settings={defaultSettings} onChange={vi.fn()} />);
    const select = screen.getByTestId('select');
    expect(select.getAttribute('data-value')).toBe('private');
  });

  it('shows Data Sharing label', () => {
    wrap(<PrivacySettings settings={defaultSettings} onChange={vi.fn()} />);
    expect(screen.getByText('Data Sharing')).toBeTruthy();
  });

  it('shows Analytics Tracking label', () => {
    wrap(<PrivacySettings settings={defaultSettings} onChange={vi.fn()} />);
    expect(screen.getByText('Analytics Tracking')).toBeTruthy();
  });

  it('calls onChange when profileVisibility select changes', () => {
    const onChange = vi.fn();
    wrap(<PrivacySettings settings={defaultSettings} onChange={onChange} />);
    const select = screen.getByTestId('select').querySelector('select')!;
    fireEvent.change(select, { target: { value: 'public' } });
    expect(onChange).toHaveBeenCalledWith({ profileVisibility: 'public' });
  });

  it('calls onChange when data sharing toggled', () => {
    const onChange = vi.fn();
    wrap(<PrivacySettings settings={defaultSettings} onChange={onChange} />);
    const switches = screen.getAllByRole('checkbox');
    fireEvent.click(switches[0]);
    expect(onChange).toHaveBeenCalled();
  });
});

describe('SecurityAlertSettings (PrivacyAndAlertSettings)', () => {
  it('renders the card', () => {
    wrap(<SecurityAlertSettings settings={defaultSettings} onChange={vi.fn()} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Security Alerts title', () => {
    wrap(<SecurityAlertSettings settings={defaultSettings} onChange={vi.fn()} />);
    expect(screen.getAllByText('Security Alerts').length).toBeGreaterThanOrEqual(1);
  });

  it('shows Login Alerts label', () => {
    wrap(<SecurityAlertSettings settings={defaultSettings} onChange={vi.fn()} />);
    expect(screen.getByText('Login Alerts')).toBeTruthy();
  });

  it('shows Password Change Alerts label', () => {
    wrap(<SecurityAlertSettings settings={defaultSettings} onChange={vi.fn()} />);
    expect(screen.getByText('Password Change Alerts')).toBeTruthy();
  });

  it('shows Security Alerts label', () => {
    wrap(<SecurityAlertSettings settings={defaultSettings} onChange={vi.fn()} />);
    // card title + label both say "Security Alerts" — use getAllByText
    const matches = screen.getAllByText('Security Alerts');
    expect(matches.length).toBeGreaterThanOrEqual(1);
  });

  it('renders three switches', () => {
    wrap(<SecurityAlertSettings settings={defaultSettings} onChange={vi.fn()} />);
    expect(screen.getAllByRole('checkbox').length).toBe(3);
  });

  it('loginAlerts switch reflects state', () => {
    wrap(<SecurityAlertSettings settings={defaultSettings} onChange={vi.fn()} />);
    const switches = screen.getAllByRole('checkbox') as HTMLInputElement[];
    expect(switches[0].checked).toBe(true);
  });

  it('calls onChange when login alerts toggled', () => {
    const onChange = vi.fn();
    wrap(<SecurityAlertSettings settings={defaultSettings} onChange={onChange} />);
    const switches = screen.getAllByRole('checkbox');
    fireEvent.click(switches[0]);
    expect(onChange).toHaveBeenCalled();
  });

  it('shows separator between items', () => {
    wrap(<SecurityAlertSettings settings={defaultSettings} onChange={vi.fn()} />);
    expect(screen.getAllByTestId('separator').length).toBeGreaterThan(0);
  });

  it('shows login alert description', () => {
    wrap(<SecurityAlertSettings settings={defaultSettings} onChange={vi.fn()} />);
    expect(screen.getByText(/Get notified of new login attempts/)).toBeTruthy();
  });
});
