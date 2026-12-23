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

// Class / grade-level option sources for the scoped-group target selectors.
// "By Class" now resolves recipients server-side from class_sections, so the
// picker loads class_section { id, name } rows via useQuery(fetchClassSections)
// (async) — NOT the old useClasses hook, which carried classes.id and reached
// zero recipients. Grade levels still come from useGradeLevels (sync).
vi.mock('@/lib/api/classes', () => ({
  fetchClassSections: vi.fn(async () => [{ id: 'c1', name: 'Grade 1A' }, { id: 'c2', name: 'Grade 1B' }]),
}));
vi.mock('@/hooks/useGradeLevels', () => ({
  useGradeLevels: () => ({ gradeLevels: [{ id: 'g1', name: 'Primary 1' }], isLoading: false }),
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ label, checked, onCheckedChange }: any) => (
    <label data-testid="checkbox">
      <input type="checkbox" checked={!!checked} onChange={(e) => onCheckedChange?.(e.target.checked)} />
      {label}
    </label>
  ),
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

// Render Select as a real native <select> so tests can switch recipientType
// and exercise the scoped-group (class / grade_level) target selectors.
vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => (
    <select data-testid="select" value={value} onChange={(e) => onValueChange(e.target.value)}>{children}</select>
  ),
  SelectContent: ({ children }: any) => <>{children}</>,
  SelectItem: ({ children, value }: any) => <option value={value}>{children}</option>,
  SelectTrigger: () => null,
  SelectValue: () => null,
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

  it('shows the page header, recipient group options defaulting to All Parents, and the message box', () => {
    const { getByTestId, getByText, getByPlaceholderText } = wrap(<SMSBroadcast />);
    expect(getByTestId('pageheader')).toHaveAttribute('title', 'SMS Broadcast');
    expect(getByText('Recipient Group')).toBeInTheDocument();
    expect(getByTestId('select')).toHaveValue('all_parents');
    expect(getByText('By Class')).toBeInTheDocument();
    expect(getByText('By Grade Level')).toBeInTheDocument();
    expect(getByPlaceholderText('Type your message here... (160 chars = 1 SMS)')).toHaveValue('');
    expect(mockSendBulk).not.toHaveBeenCalled();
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

  it('blocks a "By Class" broadcast until a class target is chosen, then sends filterIds', async () => {
    const { getByTestId, getAllByTestId, findAllByTestId } = wrap(<SMSBroadcast />);

    fireEvent.change(getByTestId('textarea'), { target: { value: 'Closed tomorrow' } });
    fireEvent.change(getByTestId('select'), { target: { value: 'class' } });

    // No class selected yet → Send must NOT dispatch a zero-recipient broadcast.
    const sendButton = getAllByTestId('button')[0];
    fireEvent.click(sendButton);
    expect(mockSendBulk).not.toHaveBeenCalled();

    // class_section options load asynchronously via useQuery(fetchClassSections);
    // wait for them, then pick a class and send → the class_section id must
    // travel to the backend as filterIds.
    const checkboxes = await findAllByTestId('checkbox');
    const firstClass = checkboxes[0].querySelector('input')!;
    fireEvent.click(firstClass);
    fireEvent.click(sendButton);

    expect(mockSendBulk).toHaveBeenCalledTimes(1);
    expect(mockSendBulk).toHaveBeenCalledWith(
      { recipientType: 'class', message: 'Closed tomorrow', filterIds: ['c1'] },
      expect.objectContaining({ onSuccess: expect.any(Function) })
    );
  });

  it('does not expose the unimplemented "Custom List" option', () => {
    const { queryByText } = wrap(<SMSBroadcast />);
    expect(queryByText('Custom List')).toBeNull();
  });
});
