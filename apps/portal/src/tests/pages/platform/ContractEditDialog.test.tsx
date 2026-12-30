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

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ children, ...props }: any) => <div data-testid="textarea" {...props}>{children}</div>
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

import { ContractEditDialog } from '@/pages/platform/ContractEditDialog';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const sampleContract = {
  id: 'contract-new',
  tenant_id: 't1',
  tenant_name: 'Sunshine Academy',
  contract_number: 'CTR-001',
  type: 'standard' as const,
  start_date: '2025-01-01',
  end_date: '2025-12-31',
  value: 120000,
  payment_terms: 'Monthly',
  sla_level: 'basic' as const,
  status: 'active' as const,
  notes: 'Test contract notes',
  auto_renew: false
};

describe('ContractEditDialog', () => {
  it('Save sends the edited contract to onSave and Cancel closes via onOpenChange(false)', () => {
    const onSave = vi.fn();
    const onOpenChange = vi.fn();
    const { getByText } = wrap(
      <ContractEditDialog
        open={true}
        onOpenChange={onOpenChange}
        editing={sampleContract}
        setEditing={vi.fn()}
        onSave={onSave}
      />
    );
    fireEvent.click(getByText('Save'));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith(sampleContract);
    expect(onOpenChange).not.toHaveBeenCalled();
    fireEvent.click(getByText('Cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('Save with no contract being edited does not call onSave', () => {
    const onSave = vi.fn();
    const { getByText } = wrap(
      <ContractEditDialog
        open={false}
        onOpenChange={vi.fn()}
        editing={null}
        setEditing={vi.fn()}
        onSave={onSave}
      />
    );
    fireEvent.click(getByText('Save'));
    expect(onSave).not.toHaveBeenCalled();
  });

  it('renders dialog element', () => {
    const { getByTestId } = wrap(
      <ContractEditDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={null}
        setEditing={vi.fn()}
        onSave={vi.fn()}
      />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('shows New Contract title when id starts with contract-', () => {
    const { getByText } = wrap(
      <ContractEditDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={sampleContract}
        setEditing={vi.fn()}
        onSave={vi.fn()}
      />
    );
    expect(getByText('New Contract')).toBeTruthy();
  });

  it('shows Edit Contract title for existing contract', () => {
    const existing = { ...sampleContract, id: 'existing-id-123' };
    const { getByText } = wrap(
      <ContractEditDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={existing}
        setEditing={vi.fn()}
        onSave={vi.fn()}
      />
    );
    expect(getByText('Edit Contract')).toBeTruthy();
  });

  it('shows field labels when editing is provided', () => {
    const { getByText } = wrap(
      <ContractEditDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={sampleContract}
        setEditing={vi.fn()}
        onSave={vi.fn()}
      />
    );
    expect(getByText('Tenant Name')).toBeTruthy();
    expect(getByText('Contract Number')).toBeTruthy();
    expect(getByText('Type')).toBeTruthy();
    expect(getByText('Start Date')).toBeTruthy();
    expect(getByText('End Date')).toBeTruthy();
  });

  it('shows cancel and save buttons', () => {
    const { getByText } = wrap(
      <ContractEditDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={sampleContract}
        setEditing={vi.fn()}
        onSave={vi.fn()}
      />
    );
    expect(getByText('Cancel')).toBeTruthy();
    expect(getByText('Save')).toBeTruthy();
  });

  it('renders no form fields when editing is null', () => {
    const { queryByText } = wrap(
      <ContractEditDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={null}
        setEditing={vi.fn()}
        onSave={vi.fn()}
      />
    );
    expect(queryByText('Tenant Name')).toBeNull();
  });

  it('shows notes textarea when editing is provided', () => {
    const { getByTestId } = wrap(
      <ContractEditDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={sampleContract}
        setEditing={vi.fn()}
        onSave={vi.fn()}
      />
    );
    expect(getByTestId('textarea')).toBeTruthy();
  });

  it('renders tenant name input with correct value', () => {
    const { getAllByTestId } = wrap(
      <ContractEditDialog
        open={true}
        onOpenChange={vi.fn()}
        editing={sampleContract}
        setEditing={vi.fn()}
        onSave={vi.fn()}
      />
    );
    const inputs = getAllByTestId('input');
    const tenantInput = inputs.find((el: any) => el.value === 'Sunshine Academy');
    expect(tenantInput).toBeTruthy();
  });
});
