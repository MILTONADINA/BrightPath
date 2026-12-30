import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/api/ai', () => ({
  suggestMessage: vi.fn().mockResolvedValue({ text: 'AI suggestion text' }),
}));

const sendMessage = vi.hoisted(() => vi.fn());
vi.mock('@/components/communication/useMessageSend', () => ({
  useMessageSend: () => ({
    sendMessage,
    smsAccess: { allowed: true },
    whatsappAccess: { allowed: false },
  }),
}));

vi.mock('@/components/communication/AiSuggestionPanel', () => ({
  AiSuggestionButton: ({ isGeneratingAI, subject, onSuggest }: any) => (
    <button data-testid="ai-suggest-button" onClick={onSuggest} disabled={isGeneratingAI || !subject}>
      {isGeneratingAI ? 'Generating...' : 'Suggest Message'}
    </button>
  ),
  AiSuggestionCard: ({ aiSuggestion, showAiSuggestion, onUseSuggestion, onDismiss }: any) =>
    showAiSuggestion && aiSuggestion ? (
      <div data-testid="ai-suggestion-card">
        <span>{aiSuggestion}</span>
        <button onClick={onUseSuggestion}>Use This</button>
        <button onClick={onDismiss}>Dismiss</button>
      </div>
    ) : null,
}));

vi.mock('@mui/icons-material/Close', () => ({ default: (props: any) => <span data-testid="close-icon" {...props} /> }));
vi.mock('@mui/icons-material/Send', () => ({ default: (props: any) => <span data-testid="send-icon" {...props} /> }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="card-content" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="card-header" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="card-title" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button data-testid="send-button" onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ value, onChange, placeholder, id, ...props }: any) => (
    <input data-testid={`input-${id || 'field'}`} value={value} onChange={onChange} placeholder={placeholder} {...props} />
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, placeholder, id, ...props }: any) => (
    <textarea data-testid={`textarea-${id || 'field'}`} value={value} onChange={onChange} placeholder={placeholder} {...props} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div data-testid="select">{children}</div>,
  SelectTrigger: ({ children, id, ...props }: any) => <div data-testid={`select-trigger-${id || 'sel'}`} {...props}>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value, disabled, ...props }: any) => (
    <div data-testid={`select-item-${value}`} data-disabled={disabled} {...props}>{children}</div>
  ),
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

import { MessageComposer } from '@/components/communication/MessageComposer';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('MessageComposer', () => {
  it('shows Compose Message title', () => {
    wrap(<MessageComposer />);
    expect(screen.getByText('Compose Message')).toBeTruthy();
  });

  it('renders channel select trigger', () => {
    wrap(<MessageComposer />);
    expect(screen.getByTestId('select-trigger-channel')).toBeTruthy();
  });

  it('DEC-MSG does not offer an email send that the backend always refuses', () => {
    wrap(<MessageComposer />);
    expect(screen.queryByTestId('select-item-email')).toBeNull();
    expect(screen.getByTestId('select-item-sms')).toBeTruthy();
    expect(screen.getByTestId('select-item-whatsapp')).toBeTruthy();
  });

  it('renders subject input', () => {
    wrap(<MessageComposer />);
    expect(screen.getByTestId('input-subject')).toBeTruthy();
  });

  it('renders body textarea', () => {
    wrap(<MessageComposer />);
    expect(screen.getByTestId('textarea-body')).toBeTruthy();
  });

  it('shows Send Message button', () => {
    wrap(<MessageComposer />);
    expect(screen.getByText('Send Message')).toBeTruthy();
  });

  it('Send Message button is disabled when subject and body are empty', () => {
    wrap(<MessageComposer />);
    const btn = screen.getByText('Send Message').closest('button');
    expect(btn).toBeDisabled();
  });

  it('enables Send button when subject and body are filled', () => {
    wrap(<MessageComposer />);
    fireEvent.change(screen.getByTestId('input-subject'), { target: { value: 'Hello' } });
    fireEvent.change(screen.getByTestId('textarea-body'), { target: { value: 'Body text' } });
    const btn = screen.getByText('Send Message').closest('button');
    expect(btn).not.toBeDisabled();
  });

  it('renders AI suggest button', () => {
    wrap(<MessageComposer />);
    expect(screen.getByTestId('ai-suggest-button')).toBeTruthy();
  });

  it('sends the typed SMS to all recipients, then clears the form and calls onSent', async () => {
    sendMessage.mockReset();
    sendMessage.mockResolvedValue(true);
    const onSent = vi.fn();
    wrap(<MessageComposer onSent={onSent} />);
    fireEvent.change(screen.getByTestId('input-subject'), { target: { value: 'Trip' } });
    fireEvent.change(screen.getByTestId('textarea-body'), { target: { value: 'Bus leaves at 8.' } });
    expect(sendMessage).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Send Message'));
    await waitFor(() => expect(onSent).toHaveBeenCalledTimes(1));
    expect(sendMessage).toHaveBeenCalledWith({
      subject: 'Trip',
      body: 'Bus leaves at 8.',
      channel: 'sms',
      recipientType: 'all',
      recipients: [],
    });
    expect(screen.getByTestId('input-subject')).toHaveValue('');
    expect(screen.getByTestId('textarea-body')).toHaveValue('');
  });

  it('keeps the draft and does not call onSent when the send is not accepted', async () => {
    sendMessage.mockReset();
    sendMessage.mockResolvedValue(false);
    const onSent = vi.fn();
    wrap(<MessageComposer onSent={onSent} />);
    fireEvent.change(screen.getByTestId('input-subject'), { target: { value: 'Trip' } });
    fireEvent.change(screen.getByTestId('textarea-body'), { target: { value: 'Bus leaves at 8.' } });
    fireEvent.click(screen.getByText('Send Message'));
    await waitFor(() => expect(sendMessage).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByText('Send Message').closest('button')).not.toBeDisabled());
    expect(onSent).not.toHaveBeenCalled();
    expect(screen.getByTestId('input-subject')).toHaveValue('Trip');
  });
});
