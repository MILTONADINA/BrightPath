import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const deleteMutateAsync = vi.hoisted(() => vi.fn());
const dialogProps = vi.hoisted(() => ({ current: null as null | { onConfirm: () => Promise<void> | void } }));

let feeProfilesResult: { data: any; isLoading: boolean } = { data: null, isLoading: true };
vi.mock('@/hooks/useFees', () => ({
  useFeeProfiles: () => ({ ...feeProfilesResult, error: null, refetch: vi.fn() }),
  useFeeStats: () => ({ data: { currency: 'NGN' } }),
  useDeleteFeeProfile: () => ({ data: null, isLoading: true, error: null, mutate: vi.fn(), mutateAsync: deleteMutateAsync, isPending: false, refetch: vi.fn() })
}));

vi.mock('@/lib/exportUtils', () => ({
  exportFeeProfiles: vi.fn()
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/confirmation-dialog', () => ({
  ConfirmationDialog: ({ onConfirm }: { onConfirm: () => Promise<void> | void }) => {
    dialogProps.current = { onConfirm };
    return <div data-testid="confirmationdialog" />;
  }
}));

vi.mock('@/components/fees/FeeProfileDialog', () => ({
  CreateFeeProfileDialog: (props: any) => <div data-testid="CreateFeeProfileDialog">{props.children || 'CreateFeeProfileDialog'}</div>
}));

import { FeeProfilesTab } from '@/components/fees/FeeProfilesTab';
import { exportFeeProfiles } from '@/lib/exportUtils';
import { toast } from 'sonner';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('FeeProfilesTab', () => {
  it('while profiles load shows Loading..., no empty-state, and a disabled Export', () => {
    feeProfilesResult = { data: null, isLoading: true };
    const { getByText, queryByText } = wrap(<FeeProfilesTab />);
    expect(getByText('Loading...')).toBeInTheDocument();
    expect(queryByText('No Fee Profiles')).toBeNull();
    expect(getByText('Export').closest('[data-testid="button"]')).toHaveAttribute('disabled');
  });

  it('renders fee structures in the tenant currency', () => {
    feeProfilesResult = {
      isLoading: false,
      data: [{
        id: 'fp1',
        name: 'Tuition',
        amount: '15000.00',
        is_mandatory: true,
        grade_level_id: 'grade-3',
        grade_levels: { name: 'Grade 3' },
        billing_frequency: 'per_term',
      }],
    };
    const { getByText, queryByText } = wrap(<FeeProfilesTab />);
    expect(getByText('₦ 15,000')).toBeInTheDocument();
    expect(getByText('Grade 3')).toBeInTheDocument();
    expect(getByText('per term')).toBeInTheDocument();
    expect(queryByText('All Classes')).toBeNull();
    expect(queryByText('All Terms')).toBeNull();
    expect(queryByText(/KES 15,000/)).toBeNull();
  });

  it('awaits fee export failure and reports it instead of claiming success', async () => {
    vi.mocked(exportFeeProfiles).mockRejectedValueOnce(new Error('write failed'));
    const { getByText } = wrap(<FeeProfilesTab />);
    fireEvent.click(getByText('Export'));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Failed to export fee profiles'));
    expect(toast.success).not.toHaveBeenCalled();
  });

  describe('delete failure', () => {
    const profile = { id: 'fp1', name: 'Tuition', amount: '15000.00', is_mandatory: true, grade_level_id: 'g3', grade_levels: { name: 'Grade 3' }, billing_frequency: 'per_term' };
    const openDelete = () => {
      feeProfilesResult = { isLoading: false, data: [profile] };
      const view = wrap(<FeeProfilesTab />);
      fireEvent.click(view.getByLabelText('Delete Tuition'));
      return view;
    };

    it('toasts the error message when deleting a fee profile rejects with an Error', async () => {
      vi.mocked(toast.error).mockClear();
      deleteMutateAsync.mockRejectedValueOnce(new Error('FK constraint'));
      openDelete();
      await dialogProps.current?.onConfirm();
      expect(deleteMutateAsync).toHaveBeenCalledWith('fp1');
      expect(toast.error).toHaveBeenCalledWith('FK constraint');
    });

    it('falls back to "Failed to delete fee profile" for a non-Error rejection', async () => {
      vi.mocked(toast.error).mockClear();
      deleteMutateAsync.mockRejectedValueOnce('nope');
      openDelete();
      await dialogProps.current?.onConfirm();
      expect(toast.error).toHaveBeenCalledWith('Failed to delete fee profile');
    });
  });
});
