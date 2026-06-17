import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

// Mirror the REAL useSMS return shape: a custom object exposing sendSMS (single,
// edge) + sendBulk (group) and isLoading/isBulkLoading. There is NO react-query
// .mutate/.isPending — both aliases share one underlying object.
const mockSendSMS = vi.fn();
const mockSendBulk = vi.fn();
const realShape = () => ({
  sendSMS: mockSendSMS,
  sendSMSAsync: vi.fn(),
  isLoading: false,
  isError: false,
  error: null,
  sendBulk: mockSendBulk,
  sendBulkAsync: vi.fn(),
  isBulkLoading: false,
  isBulkError: false,
  bulkError: null,
});
vi.mock('@/hooks/useSMS', () => ({
  useSendSms: () => realShape(),
  useSendBulkSms: () => realShape(),
}));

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

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/tabs', () => ({
  Tabs: ({ children, ...props }: any) => <div data-testid="tabs" {...props}>{children}</div>,
  TabsContent: ({ children, ...props }: any) => <div data-testid="tabscontent" {...props}>{children}</div>,
  TabsList: ({ children, ...props }: any) => <div data-testid="tabslist" {...props}>{children}</div>,
  TabsTrigger: ({ children, ...props }: any) => <div data-testid="tabstrigger" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <textarea data-testid="textarea" {...props}>{children}</textarea>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

import SMSMessagingCenter from '@/pages/messaging/SMSMessagingCenter';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SMSMessagingCenter', () => {
  beforeEach(() => {
    mockSendSMS.mockClear();
    mockSendBulk.mockClear();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<SMSMessagingCenter />);
    expect(container).toBeTruthy();
  });

  it('single Send calls sendSMS with tenant_id, to, message', () => {
    const { getAllByTestId } = wrap(<SMSMessagingCenter />);
    const inputs = getAllByTestId('input');
    const textareas = getAllByTestId('textarea');

    // inputs[0] = phone, textareas[0] = single message
    fireEvent.change(inputs[0], { target: { value: '+254700111222' } });
    fireEvent.change(textareas[0], { target: { value: 'Hi there' } });

    fireEvent.click(getAllByTestId('button')[0]);

    expect(mockSendSMS).toHaveBeenCalledTimes(1);
    expect(mockSendSMS).toHaveBeenCalledWith({
      tenant_id: 't1',
      to: '+254700111222',
      message: 'Hi there',
    });
    expect(mockSendBulk).not.toHaveBeenCalled();
  });

  it('bulk Send calls sendBulk with recipientType + message', () => {
    const { getAllByTestId } = wrap(<SMSMessagingCenter />);
    const textareas = getAllByTestId('textarea');

    // textareas[1] = bulk message; default recipientType = all_parents
    fireEvent.change(textareas[1], { target: { value: 'Closure notice' } });

    // buttons[1] = bulk send
    fireEvent.click(getAllByTestId('button')[1]);

    expect(mockSendBulk).toHaveBeenCalledTimes(1);
    expect(mockSendBulk).toHaveBeenCalledWith({
      recipientType: 'all_parents',
      message: 'Closure notice',
    });
    expect(mockSendSMS).not.toHaveBeenCalled();
  });
});
