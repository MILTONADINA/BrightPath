import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import type { ContractOverride, CreateContractOverrideInput, Tenant } from '@/lib/api/contractOverrides';

const st = vi.hoisted(() => ({
  tenants: undefined as Tenant[] | undefined,
  overrides: undefined as ContractOverride[] | undefined,
  overrideTenantIds: [] as string[],
  mutate: vi.fn<(input: CreateContractOverrideInput) => void>(),
  isPending: false,
  toast: vi.fn(),
}));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: st.toast }) }));
vi.mock('@/hooks/useContractOverrides', () => ({
  useTenantsList: () => ({ data: st.tenants }),
  useContractOverridesByTenant: (tenantId: string) => {
    st.overrideTenantIds.push(tenantId);
    return { data: tenantId ? st.overrides : undefined };
  },
  useCreateContractOverride: () => ({ mutate: st.mutate, isPending: st.isPending }),
}));

import ContractOverrides from '@/pages/settings/ContractOverrides';

const tenants: Tenant[] = [
  { id: 't-acacia', name: 'Acacia Academy' },
  { id: 't-baobab', name: 'Baobab High' },
];
const override = (o: Partial<ContractOverride>): ContractOverride => ({
  id: 'ov-1', tenant_id: 't-baobab', feature_key: 'max_students', override_value: 1200, is_enabled: true,
  reason: 'Signed enterprise addendum', created_by: 'u1', expires_at: null, created_at: '2026-11-01T00:00:00Z', updated_at: '2026-11-01T00:00:00Z',
  ...o,
});

function chooseTenant(name: string) {
  fireEvent.mouseDown(screen.getByRole('combobox'));
  fireEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name }));
}

beforeEach(() => {
  st.tenants = tenants;
  st.overrides = [override({}), override({ id: 'ov-2', feature_key: 'sms_quota', override_value: null, is_enabled: false, reason: null })];
  st.overrideTenantIds = [];
  st.mutate.mockReset();
  st.isPending = false;
  st.toast.mockReset();
});

describe('ContractOverrides', () => {
  it('shows the heading and tenant picker only, with no override form, until a tenant is chosen', () => {
    render(<ContractOverrides />);
    expect(screen.getByRole('heading', { level: 1, name: 'Contract Overrides' })).toBeInTheDocument();
    expect(screen.getByText('Select Tenant')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create Override' })).toBeNull();
    expect(screen.queryByLabelText('Feature Key')).toBeNull();
    expect(st.overrideTenantIds.every((id) => id === '')).toBe(true);
  });

  it('lists the tenants and reads the overrides of the chosen tenant id', () => {
    render(<ContractOverrides />);
    fireEvent.mouseDown(screen.getByRole('combobox'));
    expect(within(screen.getByRole('listbox')).getAllByRole('option').map((o) => o.textContent)).toEqual(['Acacia Academy', 'Baobab High']);
    fireEvent.click(screen.getByRole('option', { name: 'Baobab High' }));
    expect(st.overrideTenantIds[st.overrideTenantIds.length - 1]).toBe('t-baobab');
    expect(screen.getByText('max_students')).toBeInTheDocument();
    expect(screen.getByText('Value: 1200')).toBeInTheDocument();
    expect(screen.getByText('Reason: Signed enterprise addendum')).toBeInTheDocument();
    expect(screen.getByText('sms_quota')).toBeInTheDocument();
  });

  it('shows "No overrides configured" when the tenant has none', () => {
    st.overrides = [];
    render(<ContractOverrides />);
    chooseTenant('Acacia Academy');
    expect(screen.getByText('No overrides configured')).toBeInTheDocument();
  });

  it('keeps Create Override disabled until a feature key is typed, and while a create is pending', () => {
    render(<ContractOverrides />);
    chooseTenant('Acacia Academy');
    const create = screen.getByRole('button', { name: 'Create Override' });
    expect(create).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Feature Key'), { target: { value: 'max_staff' } });
    expect(create).toBeEnabled();
  });

  it('is disabled while the create mutation is pending', () => {
    st.isPending = true;
    render(<ContractOverrides />);
    chooseTenant('Acacia Academy');
    fireEvent.change(screen.getByLabelText('Feature Key'), { target: { value: 'max_staff' } });
    expect(screen.getByRole('button', { name: 'Create Override' })).toBeDisabled();
  });

  it('creates the override with the exact trimmed, typed payload for the chosen tenant', () => {
    render(<ContractOverrides />);
    chooseTenant('Baobab High');
    fireEvent.change(screen.getByLabelText('Feature Key'), { target: { value: '  max_staff  ' } });
    fireEvent.click(screen.getByRole('switch', { name: 'Enabled' }));
    fireEvent.change(screen.getByLabelText('Override Value (Optional)'), { target: { value: '250' } });
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: '  pilot term  ' } });
    fireEvent.change(screen.getByLabelText('Expires At (Optional)'), { target: { value: '2027-03-31' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Override' }));
    expect(st.mutate).toHaveBeenCalledTimes(1);
    expect(st.mutate).toHaveBeenCalledWith({
      tenant_id: 't-baobab',
      feature_key: 'max_staff',
      is_enabled: false,
      override_value: 250,
      reason: 'pilot term',
      expires_at: '2027-03-31',
    });
  });

  it('sends null for omitted optional fields', () => {
    render(<ContractOverrides />);
    chooseTenant('Acacia Academy');
    fireEvent.change(screen.getByLabelText('Feature Key'), { target: { value: 'sms_quota' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Override' }));
    expect(st.mutate).toHaveBeenCalledWith({
      tenant_id: 't-acacia', feature_key: 'sms_quota', is_enabled: true, override_value: null, reason: null, expires_at: null,
    });
  });

  it('refuses a negative override value with a destructive toast and does not call the API', () => {
    render(<ContractOverrides />);
    chooseTenant('Acacia Academy');
    fireEvent.change(screen.getByLabelText('Feature Key'), { target: { value: 'max_staff' } });
    fireEvent.change(screen.getByLabelText('Override Value (Optional)'), { target: { value: '-5' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Override' }));
    expect(st.mutate).not.toHaveBeenCalled();
    expect(st.toast).toHaveBeenCalledWith({ title: 'Override value must be a positive number', variant: 'destructive' });
    expect(screen.getByLabelText('Feature Key')).toHaveValue('max_staff');
  });

  it('refuses a whitespace-only feature key without calling the API', () => {
    render(<ContractOverrides />);
    chooseTenant('Acacia Academy');
    fireEvent.change(screen.getByLabelText('Feature Key'), { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Override' }));
    expect(st.mutate).not.toHaveBeenCalled();
    expect(st.toast).toHaveBeenCalledWith({ title: 'Feature key is required', variant: 'destructive' });
  });
});
