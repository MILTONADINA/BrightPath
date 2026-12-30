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

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ ...props }: any) => <input type="checkbox" data-testid="switch" {...props} />
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>,
}));

import { SmsSettingsTab } from '@/pages/platform/SmsSettingsTab';
import type { SmsSettings } from '@/pages/platform/SmsSettingsTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultSettings: SmsSettings = {
  provider: 'africas_talking',
  enabled: true,
};

describe('SmsSettingsTab', () => {
  it('disables Send Test SMS while the phone is blank and forwards field edits', () => {
    const onSettingsChange = vi.fn();
    const onTestPhoneChange = vi.fn();
    const onTestSms = vi.fn();
    wrap(
      <SmsSettingsTab
        settings={defaultSettings}
        onSettingsChange={onSettingsChange}
        testPhone="   "
        onTestPhoneChange={onTestPhoneChange}
        onTestSms={onTestSms}
        testingSms={false}
      />
    );
    const send = screen.getByRole('button', { name: /send test sms/i }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);

    fireEvent.change(screen.getByPlaceholderText('BRIGHTPATH'), { target: { value: 'SCHOOL' } });
    expect(onSettingsChange).toHaveBeenCalledWith({ provider: 'africas_talking', enabled: true, sender_id: 'SCHOOL' });

    fireEvent.change(screen.getByPlaceholderText('+254712345678'), { target: { value: '+254700000001' } });
    expect(onTestPhoneChange).toHaveBeenCalledWith('+254700000001');
    expect(onTestSms).not.toHaveBeenCalled();
  });

  it('enables Send Test SMS for a phone number and calls onTestSms on click', () => {
    const onTestSms = vi.fn();
    wrap(
      <SmsSettingsTab
        settings={defaultSettings}
        onSettingsChange={vi.fn()}
        testPhone="+254712345678"
        onTestPhoneChange={vi.fn()}
        onTestSms={onTestSms}
        testingSms={false}
      />
    );
    const send = screen.getByRole('button', { name: /send test sms/i }) as HTMLButtonElement;
    expect(send.disabled).toBe(false);
    fireEvent.click(send);
    expect(onTestSms).toHaveBeenCalledTimes(1);
  });

  it('disables Send Test SMS and shows a progress indicator while testingSms is true', () => {
    wrap(
      <SmsSettingsTab
        settings={defaultSettings}
        onSettingsChange={vi.fn()}
        testPhone="+254712345678"
        onTestPhoneChange={vi.fn()}
        onTestSms={vi.fn()}
        testingSms={true}
      />
    );
    const send = screen.getByRole('button', { name: /send test sms/i }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);
    expect(screen.getByRole('progressbar')).toBeTruthy();
  });

  it('states that credentials are not saved or applied to live delivery', () => {
    wrap(
      <SmsSettingsTab
        settings={defaultSettings}
        onSettingsChange={vi.fn()}
        testPhone="+254712345678"
        onTestPhoneChange={vi.fn()}
        onTestSms={vi.fn()}
        testingSms={false}
      />
    );
    expect(screen.getByTestId('sms-not-applied').textContent).toMatch(/does not configure live sms delivery/i);
    expect(screen.queryByText('Save SMS Settings')).toBeNull();
    expect(screen.queryByText('SMS is enabled')).toBeNull();
  });
});
