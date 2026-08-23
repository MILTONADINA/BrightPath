import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useController } from 'react-hook-form';

// Verifies the in-app channel sends via the real conversation-based contract:
//   POST /conversations { type:'direct', participant_ids:[recipientId] }
//   POST /conversations/:id/messages { content }
// and NEVER posts the old client-supplied /messages body that the backend
// ValidationPipe rejects (tenant_id/sender_id/recipient_ids/subject/...).

const { toastFn, post, get } = vi.hoisted(() => ({
  toastFn: vi.fn(),
  post: vi.fn(),
  get: vi.fn(),
}));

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

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: toastFn }) }));
vi.mock('@/hooks/useSMS', () => ({ useSMS: () => ({ sendSMSAsync: vi.fn() }) }));
vi.mock('@/hooks/useWhatsApp', () => ({ useWhatsApp: () => ({ sendWhatsAppAsync: vi.fn() }) }));

vi.mock('@/lib/consents/consentService', () => ({
  consentService: {
    checkConsentWithFallback: vi.fn().mockResolvedValue({ canSend: true, channel: 'in_app' }),
  },
  MessageChannel: {},
}));

vi.mock('@/lib/backend-api', () => ({ backendApi: { get, post } }));
vi.mock('@/lib/services/edgeFunctionService', () => ({ invokeEdgeFunction: vi.fn() }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, disabled, type }: any) => (
    <button data-testid="send" disabled={disabled} type={type}>{children}</button>
  ),
}));

// Real react-hook-form controller so the message value actually updates state
// and passes the zod min(1) validation in form.handleSubmit.
vi.mock('@/components/ui/textarea', () => ({
  Textarea: (props: any) => <textarea data-testid="textarea" {...props} />,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, onValueChange }: any) => (
    <div data-testid="select">
      <button data-testid="pick-in-app" type="button" onClick={() => onValueChange('in_app')}>
        pick
      </button>
      {children}
    </div>
  ),
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children }: any) => <div>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/form', () => ({
  Form: ({ children }: any) => <div>{children}</div>,
  FormControl: ({ children }: any) => <div>{children}</div>,
  FormField: ({ control, name, render: renderFn }: any) => {
    const { field } = useController({ control, name });
    return renderFn({ field });
  },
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
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );

describe('MessageComposer in-app send', () => {
  beforeEach(() => {
    post.mockReset();
    get.mockReset();
    toastFn.mockReset();
  });

  it('resolves the conversation then sends with the conversation-based contract', async () => {
    post.mockImplementation((url: string) =>
      url === '/conversations'
        ? Promise.resolve({ data: { id: 'conv-123' } })
        : Promise.resolve({ data: { id: 'msg-1' } }),
    );

    wrap(<MessageComposer recipientId="r1" recipientName="Jane Doe" onSent={vi.fn()} />);

    // Type a message (real RHF controller drives validation state).
    fireEvent.change(screen.getByTestId('textarea'), { target: { value: 'Hello there' } });

    // Drive consent check for the in_app channel.
    fireEvent.click(screen.getByTestId('pick-in-app'));
    await waitFor(() => expect(screen.getByText(/Can send via/i)).toBeTruthy());

    const sendBtn = screen.getByTestId('send') as HTMLButtonElement;
    await waitFor(() => expect(sendBtn.disabled).toBe(false));
    fireEvent.click(sendBtn);

    await waitFor(() => {
      expect(post).toHaveBeenCalledWith('/conversations', {
        type: 'direct',
        participant_ids: ['r1'],
      });
    });

    expect(post).toHaveBeenCalledWith('/conversations/conv-123/messages', {
      content: 'Hello there',
      message_type: 'text',
      clientMessageId: expect.any(String),
    });

    // Must NOT post the old, rejected /messages body shape.
    const postedUrls = post.mock.calls.map((c) => c[0]);
    expect(postedUrls).not.toContain('/messages');
  });
});
