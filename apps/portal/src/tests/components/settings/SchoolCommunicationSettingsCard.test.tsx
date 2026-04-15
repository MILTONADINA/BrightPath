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
  Switch: ({ checked, onCheckedChange, ...props }: any) => (
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onCheckedChange?.(e.target.checked)}
      data-testid="switch"
      {...props}
    />
  ),
}));

import { SchoolCommunicationSettingsCard } from '@/components/settings/SchoolCommunicationSettingsCard';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultSettings = {
  enableSMS: true,
  enableEmail: false,
  enableWhatsApp: true,
};

describe('SchoolCommunicationSettingsCard', () => {
  it('renders the card', () => {
    wrap(<SchoolCommunicationSettingsCard settings={defaultSettings} onToggle={vi.fn()} />);
    expect(screen.getByTestId('card')).toBeTruthy();
  });

  it('shows Communication Settings title', () => {
    wrap(<SchoolCommunicationSettingsCard settings={defaultSettings} onToggle={vi.fn()} />);
    expect(screen.getByText('Communication Settings')).toBeTruthy();
  });

  it('shows Enable SMS Notifications label', () => {
    wrap(<SchoolCommunicationSettingsCard settings={defaultSettings} onToggle={vi.fn()} />);
    expect(screen.getByText('Enable SMS Notifications')).toBeTruthy();
  });

  it('shows Enable Email Notifications label', () => {
    wrap(<SchoolCommunicationSettingsCard settings={defaultSettings} onToggle={vi.fn()} />);
    expect(screen.getByText('Enable Email Notifications')).toBeTruthy();
  });

  it('shows Enable WhatsApp Notifications label', () => {
    wrap(<SchoolCommunicationSettingsCard settings={defaultSettings} onToggle={vi.fn()} />);
    expect(screen.getByText('Enable WhatsApp Notifications')).toBeTruthy();
  });

  it('renders three switches', () => {
    wrap(<SchoolCommunicationSettingsCard settings={defaultSettings} onToggle={vi.fn()} />);
    expect(screen.getAllByTestId('switch').length).toBe(3);
  });

  it('SMS switch reflects enableSMS state', () => {
    wrap(<SchoolCommunicationSettingsCard settings={defaultSettings} onToggle={vi.fn()} />);
    const switches = screen.getAllByTestId('switch') as HTMLInputElement[];
    expect(switches[0].checked).toBe(true);
  });

  it('Email switch reflects enableEmail state', () => {
    wrap(<SchoolCommunicationSettingsCard settings={defaultSettings} onToggle={vi.fn()} />);
    const switches = screen.getAllByTestId('switch') as HTMLInputElement[];
    expect(switches[1].checked).toBe(false);
  });

  it('WhatsApp switch reflects enableWhatsApp state', () => {
    wrap(<SchoolCommunicationSettingsCard settings={defaultSettings} onToggle={vi.fn()} />);
    const switches = screen.getAllByTestId('switch') as HTMLInputElement[];
    expect(switches[2].checked).toBe(true);
  });

  it('calls onToggle with enableSMS when SMS toggled', () => {
    const onToggle = vi.fn();
    wrap(<SchoolCommunicationSettingsCard settings={defaultSettings} onToggle={onToggle} />);
    const switches = screen.getAllByTestId('switch');
    fireEvent.click(switches[0]);
    expect(onToggle).toHaveBeenCalledWith('enableSMS', false);
  });

  it('calls onToggle with enableEmail when Email toggled', () => {
    const onToggle = vi.fn();
    wrap(<SchoolCommunicationSettingsCard settings={defaultSettings} onToggle={onToggle} />);
    const switches = screen.getAllByTestId('switch');
    fireEvent.click(switches[1]);
    expect(onToggle).toHaveBeenCalledWith('enableEmail', true);
  });

  it('calls onToggle with enableWhatsApp when WhatsApp toggled', () => {
    const onToggle = vi.fn();
    wrap(<SchoolCommunicationSettingsCard settings={defaultSettings} onToggle={onToggle} />);
    const switches = screen.getAllByTestId('switch');
    fireEvent.click(switches[2]);
    expect(onToggle).toHaveBeenCalledWith('enableWhatsApp', false);
  });

  it('shows SMS description text', () => {
    wrap(<SchoolCommunicationSettingsCard settings={defaultSettings} onToggle={vi.fn()} />);
    expect(screen.getByText(/Send SMS messages to parents and students/)).toBeTruthy();
  });

  it('shows Email description text', () => {
    wrap(<SchoolCommunicationSettingsCard settings={defaultSettings} onToggle={vi.fn()} />);
    expect(screen.getByText(/Send email notifications/)).toBeTruthy();
  });

  it('shows WhatsApp description text', () => {
    wrap(<SchoolCommunicationSettingsCard settings={defaultSettings} onToggle={vi.fn()} />);
    expect(screen.getByText(/Send WhatsApp messages/)).toBeTruthy();
  });

  it('renders separators between items', () => {
    wrap(<SchoolCommunicationSettingsCard settings={defaultSettings} onToggle={vi.fn()} />);
    expect(screen.getAllByTestId('separator').length).toBeGreaterThanOrEqual(2);
  });

  it('renders with all settings false', () => {
    const allOff = { enableSMS: false, enableEmail: false, enableWhatsApp: false };
    wrap(<SchoolCommunicationSettingsCard settings={allOff} onToggle={vi.fn()} />);
    const switches = screen.getAllByTestId('switch') as HTMLInputElement[];
    expect(switches.every((s) => !s.checked)).toBe(true);
  });
});
