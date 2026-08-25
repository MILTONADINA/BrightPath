import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

// Mirror the REAL useSMS return shape: a single hook exposing sendSMS (single,
// edge) + sendBulk (group) and isLoading/isBulkLoading. There is NO react-query
// .mutate/.isPending. useSMS / useSendSms / useSendBulkSms are the SAME hook —
// the component now imports useSMS and destructures all four off one instance.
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
  useSMS: () => realShape(),
  useSendSms: () => realShape(),
  useSendBulkSms: () => realShape(),
}));

vi.mock('@/hooks/useClasses', () => ({
  useClasses: () => ({ classes: [{ id: 'class-uuid-1', name: 'Grade 1A' }] }),
}));
vi.mock('@/hooks/useGradeLevels', () => ({
  useGradeLevels: () => ({ gradeLevels: [{ id: 'grade-uuid-1', name: 'Grade 1' }] }),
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

// Interactive Select mock: a native <select> so fireEvent.change drives the
// page's recipient-group / class / grade-level state machine.
vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <select data-testid="select" value={value} onChange={(e) => onValueChange?.(e.target.value)}>{children}</select>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: () => null,
  SelectValue: () => null,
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
    const { container, queryByText } = wrap(<SMSMessagingCenter />);
    expect(container).toBeTruthy();
    expect(queryByText('Name (Optional)')).toBeNull();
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
    // Second arg is the mutation options carrying an onSuccess that clears the
    // composed message so a repeat click can't re-broadcast the same batch.
    expect(mockSendBulk).toHaveBeenCalledWith(
      {
        recipientType: 'all_parents',
        message: 'Closure notice',
      },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
    expect(mockSendSMS).not.toHaveBeenCalled();
  });

  it('class broadcast without a chosen class keeps Send disabled (no zero-recipient dispatch)', () => {
    const { getAllByTestId } = wrap(<SMSMessagingCenter />);
    const selects = getAllByTestId('select');

    // selects[0] = recipient group; switch to "By Class" but pick no class.
    fireEvent.change(selects[0], { target: { value: 'class' } });

    // The bulk message textarea is the last one; type into it.
    const bulkTextarea = getAllByTestId('textarea').slice(-1)[0];
    fireEvent.change(bulkTextarea, { target: { value: 'Trip reminder' } });

    // The bulk Send button (last button) is disabled -> click is a no-op.
    const buttons = getAllByTestId('button');
    fireEvent.click(buttons[buttons.length - 1]);

    expect(mockSendBulk).not.toHaveBeenCalled();
    expect(mockSendSMS).not.toHaveBeenCalled();
  });

  it('class broadcast with a chosen class passes filterIds to sendBulk', () => {
    const { getAllByTestId } = wrap(<SMSMessagingCenter />);
    let selects = getAllByTestId('select');

    // Choose "By Class" -> a second class Select appears.
    fireEvent.change(selects[0], { target: { value: 'class' } });
    selects = getAllByTestId('select');
    fireEvent.change(selects[1], { target: { value: 'class-uuid-1' } });

    const bulkTextarea = getAllByTestId('textarea').slice(-1)[0];
    fireEvent.change(bulkTextarea, { target: { value: 'Trip reminder' } });

    const buttons = getAllByTestId('button');
    fireEvent.click(buttons[buttons.length - 1]);

    expect(mockSendBulk).toHaveBeenCalledTimes(1);
    expect(mockSendBulk).toHaveBeenCalledWith(
      {
        recipientType: 'class',
        message: 'Trip reminder',
        filterIds: ['class-uuid-1'],
      },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
  });

  it('custom list dispatches the explicit phone list via single-send (sendSMS)', () => {
    const { getAllByTestId } = wrap(<SMSMessagingCenter />);
    const selects = getAllByTestId('select');

    fireEvent.change(selects[0], { target: { value: 'custom' } });

    // Custom adds a phone-list textarea before the message textarea.
    const textareas = getAllByTestId('textarea');
    const customTextarea = textareas[textareas.length - 2];
    const bulkTextarea = textareas[textareas.length - 1];
    fireEvent.change(customTextarea, { target: { value: '+254700111222, +254700333444' } });
    fireEvent.change(bulkTextarea, { target: { value: 'Custom blast' } });

    const buttons = getAllByTestId('button');
    fireEvent.click(buttons[buttons.length - 1]);

    expect(mockSendSMS).toHaveBeenCalledTimes(1);
    // Custom-list bulk routes through the single-send path with an onSuccess
    // that clears both the message and the phone list after a successful blast.
    expect(mockSendSMS).toHaveBeenCalledWith(
      {
        tenant_id: 't1',
        to: ['+254700111222', '+254700333444'],
        message: 'Custom blast',
      },
      expect.objectContaining({ onSuccess: expect.any(Function) }),
    );
    expect(mockSendBulk).not.toHaveBeenCalled();
  });
});
