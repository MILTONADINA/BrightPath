import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

type SendArgs = { tenant_id: string; to: string; message: string };
const sms = vi.hoisted(() => {
  const sendSMS = vi.fn((_args: SendArgs, opts?: { onSuccess?: () => void }) => opts?.onSuccess?.());
  return { result: { sendSMS, isLoading: false }, sendSMS };
});
vi.mock('@/hooks/useSMS', () => ({ useSMS: () => sms.result }));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled }: { children: React.ReactNode; onClick?: () => void; disabled?: boolean }) => (
    <button type="button" onClick={onClick} disabled={disabled}>{children}</button>
  )
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: React.InputHTMLAttributes<HTMLInputElement>) => <input {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...props} />
}));

import SMSMessagingPage from '@/pages/messaging/SMSMessagingPage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SMSMessagingPage', () => {
  const tile = (label: string) => screen.getByText(label).closest('[data-testid="card"]');

  it('keeps Send SMS disabled until both a phone number and a message are entered', () => {
    wrap(<SMSMessagingPage />);
    expect(screen.getByTestId('pageheader')).toHaveAttribute('title', 'SMS Messaging');
    const send = screen.getByRole('button', { name: 'Send SMS' });
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByPlaceholderText('+1234567890'), { target: { value: '+254700000001' } });
    expect(send).toBeDisabled();
    fireEvent.change(screen.getByPlaceholderText('Type your message...'), { target: { value: 'Hi' } });
    expect(send).toBeEnabled();
  });

  it('counts characters and 160-character segments as the message is typed', () => {
    wrap(<SMSMessagingPage />);
    fireEvent.change(screen.getByPlaceholderText('Type your message...'), { target: { value: 'x'.repeat(161) } });
    expect(tile('Character Count')).toHaveTextContent('161');
    expect(tile('SMS Segments')).toHaveTextContent('2');
    expect(screen.getByText('Message (161/160 per segment)')).toBeInTheDocument();
  });

  it('sends the SMS for the tenant with the typed number and message, then counts it and clears the form', () => {
    sms.sendSMS.mockClear();
    wrap(<SMSMessagingPage />);
    fireEvent.change(screen.getByPlaceholderText('+1234567890'), { target: { value: '+254700000001' } });
    fireEvent.change(screen.getByPlaceholderText('Type your message...'), { target: { value: 'School closes at noon' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send SMS' }));
    expect(sms.sendSMS).toHaveBeenCalledTimes(1);
    expect(sms.sendSMS.mock.calls[0][0]).toEqual({ tenant_id: 't1', to: '+254700000001', message: 'School closes at noon' });
    expect(tile('Sent This Session')).toHaveTextContent('1');
    expect(screen.getByPlaceholderText('+1234567890')).toHaveValue('');
  });
});
