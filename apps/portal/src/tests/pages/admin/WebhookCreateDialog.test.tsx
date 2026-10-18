import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({ Button: ({ children, ...props }: any) => <button {...props}>{children}</button> }));
vi.mock('@/components/ui/input', () => ({ Input: (props: any) => <input {...props} /> }));
vi.mock('@/components/ui/label', () => ({ Label: ({ children, ...props }: any) => <label {...props}>{children}</label> }));
vi.mock('@/components/ui/checkbox', () => ({ Checkbox: (props: any) => <input type="checkbox" {...props} /> }));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="dialog-title">{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));

import { WebhookCreateDialog } from '@/pages/admin/WebhookCreateDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultFormData = { name: '', url: '', secret: '', events: [] };

describe('WebhookCreateDialog', () => {
  it('renders nothing when closed', () => {
    const { queryByTestId } = wrap(
      <WebhookCreateDialog
        open={false}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('renders when open', () => {
    const { getByTestId } = wrap(
      <WebhookCreateDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('shows Add Webhook Endpoint title', () => {
    const { getByTestId } = wrap(
      <WebhookCreateDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    expect(getByTestId('dialog-title').textContent).toBe('Add Webhook Endpoint');
  });

  it('shows event checkboxes', () => {
    const { getByText } = wrap(
      <WebhookCreateDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    expect(getByText('Student Created')).toBeTruthy();
    expect(getByText('Payment Received')).toBeTruthy();
  });

  it('shows Add Webhook submit button', () => {
    const { getByText } = wrap(
      <WebhookCreateDialog
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
      />
    );
    expect(getByText('Add Webhook')).toBeTruthy();
  });
});
