import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' },
    roles: [],
    hasRole: () => false,
    isLoading: false,
  }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/hooks/useSMS', () => ({
  useSMS: () => ({ sendSMSAsync: vi.fn() }),
}));

vi.mock('@/hooks/useWhatsApp', () => ({
  useWhatsApp: () => ({ sendWhatsAppAsync: vi.fn() }),
}));

vi.mock('@/lib/consents/consentService', () => ({
  consentService: {
    checkConsentWithFallback: vi.fn().mockResolvedValue({ canSend: true, channel: 'in_app' }),
  },
  MessageChannel: {},
}));

vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: vi.fn(), post: vi.fn() },
}));

vi.mock('@/lib/services/edgeFunctionService', () => ({
  invokeEdgeFunction: vi.fn(),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, disabled, type, onClick, ...rest }: any) => (
    <button data-testid="button" disabled={disabled} type={type} onClick={onClick} {...rest}>{children}</button>
  ),
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ placeholder, ...rest }: any) => (
    <textarea data-testid="textarea" placeholder={placeholder} {...rest} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange, defaultValue }: any) => <div data-testid="select">{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/form', () => ({
  Form: ({ children }: any) => <div>{children}</div>,
  FormControl: ({ children }: any) => <div>{children}</div>,
  FormField: ({ render: renderFn, name }: any) => renderFn({ field: { value: '', onChange: vi.fn(), name } }),
  FormItem: ({ children }: any) => <div>{children}</div>,
  FormLabel: ({ children }: any) => <label>{children}</label>,
  FormMessage: () => null,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: any) => <div data-testid="alert">{children}</div>,
  AlertDescription: ({ children }: any) => <div>{children}</div>,
}));

import { MessageComposer } from '@/components/messaging/MessageComposer';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

const defaultProps = {
  recipientId: 'r1',
  recipientName: 'Jane Doe',
  onSent: vi.fn(),
};

describe('MessageComposer', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<MessageComposer {...defaultProps} />);
    expect(container).toBeTruthy();
  });

  it('shows recipient name', () => {
    wrap(<MessageComposer {...defaultProps} />);
    expect(screen.getByText(/Jane Doe/)).toBeTruthy();
  });

  it('renders channel select', () => {
    wrap(<MessageComposer {...defaultProps} />);
    expect(screen.getByTestId('select')).toBeTruthy();
  });

  it('renders message textarea', () => {
    wrap(<MessageComposer {...defaultProps} />);
    expect(screen.getByTestId('textarea')).toBeTruthy();
  });

  it('renders send button', () => {
    wrap(<MessageComposer {...defaultProps} />);
    expect(screen.getByTestId('button')).toBeTruthy();
  });

  it('send button shows correct label', () => {
    wrap(<MessageComposer {...defaultProps} />);
    expect(screen.getByText('Send Message')).toBeTruthy();
  });

  it('renders channel label', () => {
    wrap(<MessageComposer {...defaultProps} />);
    expect(screen.getByText('Channel')).toBeTruthy();
  });

  it('renders message label', () => {
    wrap(<MessageComposer {...defaultProps} />);
    expect(screen.getByText('Message')).toBeTruthy();
  });

  it('textarea has placeholder text', () => {
    wrap(<MessageComposer {...defaultProps} />);
    const ta = screen.getByTestId('textarea');
    expect((ta as HTMLTextAreaElement).placeholder).toBe('Type your message here...');
  });

  it('renders To: prefix with recipient name', () => {
    wrap(<MessageComposer {...defaultProps} recipientName="John Smith" />);
    expect(screen.getByText(/John Smith/)).toBeTruthy();
  });

  it('send button is initially disabled without consent', () => {
    wrap(<MessageComposer {...defaultProps} />);
    const btn = screen.getByTestId('button') as HTMLButtonElement;
    // consentStatus is null initially so canSend is falsy => disabled
    expect(btn.disabled).toBe(true);
  });

  it('renders In-App option in select items', () => {
    wrap(<MessageComposer {...defaultProps} />);
    expect(screen.getByText('In-App')).toBeTruthy();
  });

  it('renders Email option in select items', () => {
    wrap(<MessageComposer {...defaultProps} />);
    expect(screen.getByText('Email')).toBeTruthy();
  });

  it('renders SMS option in select items', () => {
    wrap(<MessageComposer {...defaultProps} />);
    expect(screen.getByText('SMS')).toBeTruthy();
  });

  it('labels the WhatsApp option as unavailable', () => {
    wrap(<MessageComposer {...defaultProps} />);
    expect(screen.getByText(/WhatsApp.*Unavailable/)).toBeTruthy();
  });
});
