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

// Mirror the REAL useSMS return shape: a custom object with sendBulk/isBulkLoading,
// NOT a react-query mutation. The page calls sendBulk(payload, { onSuccess }).
const mockSendBulk = vi.fn();
vi.mock('@/hooks/useSMS', () => ({
  useSendBulkSms: () => ({
    sendSMS: vi.fn(),
    sendSMSAsync: vi.fn(),
    isLoading: false,
    isError: false,
    error: null,
    sendBulk: mockSendBulk,
    sendBulkAsync: vi.fn(),
    isBulkLoading: false,
    isBulkError: false,
    bulkError: null,
  }),
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <textarea data-testid="textarea" {...props}>{children}</textarea>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

import SMSBroadcast from '@/pages/communication/SMSBroadcast';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SMSBroadcast', () => {
  beforeEach(() => {
    mockSendBulk.mockClear();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<SMSBroadcast />);
    expect(container).toBeTruthy();
  });

  it('clicking Send calls sendBulk with the recipient group + message', () => {
    const { getByTestId, getAllByTestId } = wrap(<SMSBroadcast />);

    fireEvent.change(getByTestId('textarea'), { target: { value: 'Term opens Monday' } });

    // The compose card's Send button is the only <button> rendered.
    const sendButton = getAllByTestId('button')[0];
    fireEvent.click(sendButton);

    expect(mockSendBulk).toHaveBeenCalledTimes(1);
    expect(mockSendBulk).toHaveBeenCalledWith(
      { recipientType: 'all_parents', message: 'Term opens Monday' },
      expect.objectContaining({ onSuccess: expect.any(Function) })
    );
  });

  it('does not call sendBulk when message is empty', () => {
    const { getAllByTestId } = wrap(<SMSBroadcast />);
    fireEvent.click(getAllByTestId('button')[0]);
    expect(mockSendBulk).not.toHaveBeenCalled();
  });
});
