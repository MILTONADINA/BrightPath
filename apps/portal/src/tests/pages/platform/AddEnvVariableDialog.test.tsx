import { describe, it, expect, vi } from 'vitest';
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

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ ...props }: any) => <input data-testid="input" {...props} />
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ ...props }: any) => <div data-testid="switch" {...props} />
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, ...props }: any) => <div data-testid="dialog" {...props}>{children}</div>,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ children, ...props }: any) => <div data-testid="selectvalue" {...props}>{children}</div>
}));

import { AddEnvVariableDialog } from '@/pages/platform/AddEnvVariableDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultNewVar = { key: '', value: '', is_secret: false, category: 'general' as const, description: '', updated_at: '' };

describe('AddEnvVariableDialog', () => {
  it('forwards open=false, uppercases a typed key into setNewVar, and Cancel closes without adding', () => {
    const onOpenChange = vi.fn();
    const setNewVar = vi.fn();
    const onAdd = vi.fn();
    const { getByTestId, getByPlaceholderText, getByText } = wrap(
      <AddEnvVariableDialog
        open={false}
        onOpenChange={onOpenChange}
        newVar={defaultNewVar}
        setNewVar={setNewVar}
        onAdd={onAdd}
      />
    );
    expect(getByTestId('dialog')).not.toHaveAttribute('open');
    fireEvent.change(getByPlaceholderText('MY_VARIABLE'), { target: { value: 'smtp_host' } });
    expect(setNewVar).toHaveBeenCalledWith({ ...defaultNewVar, key: 'SMTP_HOST' });
    // Empty key/value keeps Add disabled.
    expect(getByText('Add Variable')).toHaveAttribute('disabled');
    fireEvent.click(getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('renders dialog when open=true', () => {
    const { getByTestId } = wrap(
      <AddEnvVariableDialog
        open={true}
        onOpenChange={vi.fn()}
        newVar={defaultNewVar}
        setNewVar={vi.fn()}
        onAdd={vi.fn()}
      />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('shows Add Environment Variable title', () => {
    const { getByText } = wrap(
      <AddEnvVariableDialog
        open={true}
        onOpenChange={vi.fn()}
        newVar={defaultNewVar}
        setNewVar={vi.fn()}
        onAdd={vi.fn()}
      />
    );
    expect(getByText('Add Environment Variable')).toBeTruthy();
  });

  it('shows field labels', () => {
    const { getByText } = wrap(
      <AddEnvVariableDialog
        open={true}
        onOpenChange={vi.fn()}
        newVar={defaultNewVar}
        setNewVar={vi.fn()}
        onAdd={vi.fn()}
      />
    );
    expect(getByText('Key')).toBeTruthy();
    expect(getByText('Value')).toBeTruthy();
    expect(getByText('Category')).toBeTruthy();
  });

  it('shows cancel and add buttons', () => {
    const { getByText } = wrap(
      <AddEnvVariableDialog
        open={true}
        onOpenChange={vi.fn()}
        newVar={defaultNewVar}
        setNewVar={vi.fn()}
        onAdd={vi.fn()}
      />
    );
    expect(getByText('Cancel')).toBeTruthy();
    expect(getByText('Add Variable')).toBeTruthy();
  });

  it('shows secret toggle switch', () => {
    const { getByTestId } = wrap(
      <AddEnvVariableDialog
        open={true}
        onOpenChange={vi.fn()}
        newVar={defaultNewVar}
        setNewVar={vi.fn()}
        onAdd={vi.fn()}
      />
    );
    expect(getByTestId('switch')).toBeTruthy();
  });

  it('shows Mark as secret label', () => {
    const { getByText } = wrap(
      <AddEnvVariableDialog
        open={true}
        onOpenChange={vi.fn()}
        newVar={{ ...defaultNewVar, key: 'MY_VAR', value: 'val' }}
        setNewVar={vi.fn()}
        onAdd={vi.fn()}
      />
    );
    expect(getByText('Mark as secret')).toBeTruthy();
  });
});
