import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ ...props }: any) => <input type="checkbox" data-testid="switch" {...props} />
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open, ...props }: any) => open ? <div data-testid="dialog" {...props}>{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
}));

import { WebhookEditDialog } from '@/pages/platform/WebhookEditDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockWebhook = {
  id: 'webhook-new-1',
  name: 'My Webhook',
  url: 'https://example.com/hook',
  events: ['tenant.created'],
  is_active: true,
  failure_count: 0,
  created_at: '2024-01-01T00:00:00Z',
};

describe('WebhookEditDialog', () => {
  it('renders no dialog, fields or actions while closed', () => {
    const { queryByTestId, queryByText } = wrap(
      <WebhookEditDialog
        open={false}
        onOpenChange={vi.fn()}
        editing={null}
        onEditingChange={vi.fn()}
        onSave={vi.fn()}
        isSaving={false}
      />
    );
    expect(queryByTestId('dialog')).toBeNull();
    expect(queryByText('Save')).toBeNull();
    expect(queryByText('URL')).toBeNull();
  });

  it('reports URL and secret edits as a merged webhook, closes on Cancel, and disables Save while saving', () => {
    const onEditingChange = vi.fn();
    const onOpenChange = vi.fn();
    const onSave = vi.fn();
    const { getByDisplayValue, getByPlaceholderText, getByText } = wrap(
      <WebhookEditDialog
        open={true}
        onOpenChange={onOpenChange}
        editing={mockWebhook}
        onEditingChange={onEditingChange}
        onSave={onSave}
        isSaving={true}
      />
    );
    fireEvent.change(getByDisplayValue('https://example.com/hook'), { target: { value: 'https://new.example/h' } });
    expect(onEditingChange).toHaveBeenLastCalledWith({ ...mockWebhook, url: 'https://new.example/h' });
    fireEvent.change(getByPlaceholderText('For signature verification'), { target: { value: 's3cret' } });
    expect(onEditingChange).toHaveBeenLastCalledWith({ ...mockWebhook, secret: 's3cret' });
    expect(getByText('Save')).toBeDisabled();
    fireEvent.click(getByText('Save'));
    expect(onSave).not.toHaveBeenCalled();
    fireEvent.click(getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
  });

  it('renders dialog when open=true', () => {
    const { getByTestId } = wrap(
      <WebhookEditDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={mockWebhook}
        onEditingChange={vi.fn()}
        onSave={vi.fn()}
        isSaving={false}
      />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('shows New Webhook title when id contains webhook-', () => {
    const { getByText } = wrap(
      <WebhookEditDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={mockWebhook}
        onEditingChange={vi.fn()}
        onSave={vi.fn()}
        isSaving={false}
      />
    );
    expect(getByText('New Webhook')).toBeTruthy();
  });

  it('shows Edit Webhook title when id does not contain webhook-', () => {
    const editWebhook = { ...mockWebhook, id: 'existing-123' };
    const { getByText } = wrap(
      <WebhookEditDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={editWebhook}
        onEditingChange={vi.fn()}
        onSave={vi.fn()}
        isSaving={false}
      />
    );
    expect(getByText('Edit Webhook')).toBeTruthy();
  });

  it('shows Cancel and Save buttons', () => {
    const { getByText } = wrap(
      <WebhookEditDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={mockWebhook}
        onEditingChange={vi.fn()}
        onSave={vi.fn()}
        isSaving={false}
      />
    );
    expect(getByText('Cancel')).toBeTruthy();
    expect(getByText('Save')).toBeTruthy();
  });

  it('edits only fields consumed by the real manual probe', () => {
    const onSave = vi.fn();
    const { getByText, queryByText, queryByTestId } = wrap(
      <WebhookEditDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={mockWebhook}
        onEditingChange={vi.fn()}
        onSave={onSave}
        isSaving={false}
      />
    );
    expect(getByText('Name')).toBeTruthy();
    expect(getByText('URL')).toBeTruthy();
    expect(getByText('Secret (optional)')).toBeTruthy();
    expect(queryByText('Events')).toBeNull();
    expect(queryByText('Active')).toBeNull();
    expect(queryByTestId('switch')).toBeNull();
    expect(getByText(/Manual probe only/)).toBeTruthy();

    fireEvent.click(getByText('Save'));
    expect(onSave).toHaveBeenCalledWith(mockWebhook);
  });
});
