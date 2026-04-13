import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

vi.mock('@mui/icons-material/Chat', () => ({ default: (props: any) => <span data-testid="chat-icon" {...props} /> }));
vi.mock('@mui/icons-material/ChatBubble', () => ({ default: (props: any) => <span data-testid="chat-bubble-icon" {...props} /> }));
vi.mock('@mui/icons-material/Mail', () => ({ default: (props: any) => <span data-testid="mail-icon" {...props} /> }));
vi.mock('@mui/icons-material/People', () => ({ default: (props: any) => <span data-testid="people-icon" {...props} /> }));
vi.mock('@mui/icons-material/Phone', () => ({ default: (props: any) => <span data-testid="phone-icon" {...props} /> }));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialog-content" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialog-header" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialog-title" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialog-description" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialog-footer" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => (
    <button data-testid="button" onClick={onClick} disabled={disabled} {...props}>{children}</button>
  ),
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>,
}));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ value, onChange, placeholder, ...props }: any) => (
    <textarea data-testid="textarea" value={value} onChange={onChange} placeholder={placeholder} {...props} />
  ),
}));

vi.mock('@/components/ui/checkbox', () => ({
  Checkbox: ({ id, checked, onCheckedChange, ...props }: any) => (
    <input type="checkbox" id={id} checked={checked} onChange={(e) => onCheckedChange?.(e.target.checked)} data-testid={`checkbox-${id}`} {...props} />
  ),
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => <div data-testid="select">{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="select-trigger" {...props}>{children}</div>,
  SelectValue: ({ placeholder, ...props }: any) => <span data-testid="select-value" {...props}>{placeholder}</span>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="select-content" {...props}>{children}</div>,
  SelectItem: ({ children, value, ...props }: any) => <div data-testid={`select-item-${value}`} {...props}>{children}</div>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>,
}));

import { BulkMessagingDialog } from '@/components/communication/BulkMessagingDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

describe('BulkMessagingDialog', () => {
  it('renders nothing when open is false', () => {
    const { container } = wrap(<BulkMessagingDialog open={false} onOpenChange={vi.fn()} />);
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open is true', () => {
    wrap(<BulkMessagingDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('dialog')).toBeTruthy();
  });

  it('shows Bulk Messaging title', () => {
    wrap(<BulkMessagingDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Bulk Messaging')).toBeTruthy();
  });

  it('shows recipient group select', () => {
    wrap(<BulkMessagingDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByText('Select recipient group')).toBeTruthy();
  });

  it('shows channel checkboxes', () => {
    wrap(<BulkMessagingDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByTestId('checkbox-email')).toBeTruthy();
    expect(screen.getByTestId('checkbox-sms')).toBeTruthy();
    expect(screen.getByTestId('checkbox-whatsapp')).toBeTruthy();
  });

  it('shows email checkbox checked by default', () => {
    wrap(<BulkMessagingDialog open={true} onOpenChange={vi.fn()} />);
    const emailCheckbox = screen.getByTestId('checkbox-email') as HTMLInputElement;
    expect(emailCheckbox.checked).toBe(true);
  });

  it('shows message textarea', () => {
    wrap(<BulkMessagingDialog open={true} onOpenChange={vi.fn()} />);
    expect(screen.getByPlaceholderText('Type your message here...')).toBeTruthy();
  });

  it('calls onOpenChange when Cancel is clicked', () => {
    const onOpenChange = vi.fn();
    wrap(<BulkMessagingDialog open={true} onOpenChange={onOpenChange} />);
    const cancelBtn = screen.getAllByTestId('button').find(b => b.textContent === 'Cancel');
    if (cancelBtn) fireEvent.click(cancelBtn);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('Send Messages button is disabled when message is empty', () => {
    wrap(<BulkMessagingDialog open={true} onOpenChange={vi.fn()} />);
    const sendBtn = screen.getAllByTestId('button').find(b => b.textContent === 'Send Messages');
    expect(sendBtn).toBeDisabled();
  });

  it('updates message content when typed', () => {
    wrap(<BulkMessagingDialog open={true} onOpenChange={vi.fn()} />);
    const textarea = screen.getByPlaceholderText('Type your message here...');
    fireEvent.change(textarea, { target: { value: 'Hello everyone!' } });
    expect((textarea as HTMLTextAreaElement).value).toBe('Hello everyone!');
  });
});
