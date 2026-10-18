import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label {...props}>{children}</label>,
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ checked, onCheckedChange, ...props }: any) => (
    <input
      type="checkbox"
      checked={!!checked}
      onChange={(e) => onCheckedChange?.(e.target.checked)}
      {...props}
    />
  ),
}));

vi.mock('@/components/ui/separator', () => ({
  Separator: (props: any) => <hr {...props} />,
}));

vi.mock('lucide-react', () => ({ default: () => <svg /> }));

import { CommunicationSettings } from '@/components/settings/CommunicationSettings';

const defaultProps = {
  enableSMS: true,
  enableEmail: false,
  enableWhatsApp: true,
  onToggle: vi.fn(),
};

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CommunicationSettings', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<CommunicationSettings {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('renders Communication Settings title', () => {
    wrap(<CommunicationSettings {...defaultProps} />);
    expect(screen.getByText('Communication Settings')).toBeTruthy();
  });

  it('renders Enable SMS Notifications label', () => {
    wrap(<CommunicationSettings {...defaultProps} />);
    expect(screen.getByText('Enable SMS Notifications')).toBeTruthy();
  });

  it('renders Enable Email Notifications label', () => {
    wrap(<CommunicationSettings {...defaultProps} />);
    expect(screen.getByText('Enable Email Notifications')).toBeTruthy();
  });

  it('renders Enable WhatsApp Notifications label', () => {
    wrap(<CommunicationSettings {...defaultProps} />);
    expect(screen.getByText('Enable WhatsApp Notifications')).toBeTruthy();
  });

  it('renders SMS description text', () => {
    wrap(<CommunicationSettings {...defaultProps} />);
    expect(screen.getByText('Send SMS messages to parents and students')).toBeTruthy();
  });

  it('renders Email description text', () => {
    wrap(<CommunicationSettings {...defaultProps} />);
    expect(screen.getByText('Send email notifications')).toBeTruthy();
  });

  it('renders WhatsApp description text', () => {
    wrap(<CommunicationSettings {...defaultProps} />);
    expect(screen.getByText('Send WhatsApp messages')).toBeTruthy();
  });

  it('renders three switches', () => {
    wrap(<CommunicationSettings {...defaultProps} />);
    const switches = screen.getAllByRole('checkbox');
    expect(switches.length).toBe(3);
  });

  it('SMS switch is checked when enableSMS is true', () => {
    wrap(<CommunicationSettings {...defaultProps} enableSMS={true} />);
    const switches = screen.getAllByRole('checkbox');
    expect((switches[0] as HTMLInputElement).checked).toBe(true);
  });

  it('Email switch is unchecked when enableEmail is false', () => {
    wrap(<CommunicationSettings {...defaultProps} enableEmail={false} />);
    const switches = screen.getAllByRole('checkbox');
    expect((switches[1] as HTMLInputElement).checked).toBe(false);
  });

  it('WhatsApp switch is checked when enableWhatsApp is true', () => {
    wrap(<CommunicationSettings {...defaultProps} enableWhatsApp={true} />);
    const switches = screen.getAllByRole('checkbox');
    expect((switches[2] as HTMLInputElement).checked).toBe(true);
  });

  it('calls onToggle with enableSMS and new value when SMS toggled', () => {
    const onToggle = vi.fn();
    wrap(<CommunicationSettings {...defaultProps} onToggle={onToggle} />);
    const switches = screen.getAllByRole('checkbox');
    fireEvent.click(switches[0]);
    expect(onToggle).toHaveBeenCalledWith('enableSMS', expect.any(Boolean));
  });

  it('calls onToggle with enableEmail when Email toggled', () => {
    const onToggle = vi.fn();
    wrap(<CommunicationSettings {...defaultProps} onToggle={onToggle} />);
    const switches = screen.getAllByRole('checkbox');
    fireEvent.click(switches[1]);
    expect(onToggle).toHaveBeenCalledWith('enableEmail', expect.any(Boolean));
  });

  it('calls onToggle with enableWhatsApp when WhatsApp toggled', () => {
    const onToggle = vi.fn();
    wrap(<CommunicationSettings {...defaultProps} onToggle={onToggle} />);
    const switches = screen.getAllByRole('checkbox');
    fireEvent.click(switches[2]);
    expect(onToggle).toHaveBeenCalledWith('enableWhatsApp', expect.any(Boolean));
  });

  it('renders two separators between settings', () => {
    wrap(<CommunicationSettings {...defaultProps} />);
    const separators = screen.getAllByRole('separator');
    expect(separators.length).toBeGreaterThanOrEqual(2);
  });
});
