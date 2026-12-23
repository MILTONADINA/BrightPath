import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, act, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const updateMutateAsync = vi.fn().mockResolvedValue({ id: 'term-1' });
const createMutateAsync = vi.fn().mockResolvedValue({ id: 'term-new' });
const termsWire = vi.hoisted(() => ({
  terms: [] as unknown[],
  termsError: null as Error | null,
  years: [] as unknown[],
  yearsError: null as Error | null,
  refetchTerms: vi.fn(),
  refetchYears: vi.fn(),
}));

const sampleTerm = {
  id: 'term-1',
  tenant_id: 't1',
  academic_year_id: 'ay-1',
  name: 'Term 1',
  number: 1,
  start_date: '2026-01-15',
  end_date: '2026-04-10',
  is_current: true,
};

vi.mock('@/hooks/useAcademicData', () => ({
  useTerms: () => ({ data: termsWire.terms, isLoading: false, error: termsWire.termsError, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: termsWire.refetchTerms }),
  useCreateTerm: () => ({ data: null, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: createMutateAsync, isPending: false, refetch: vi.fn() }),
  useUpdateTerm: () => ({ data: null, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: updateMutateAsync, isPending: false, refetch: vi.fn() }),
  useDeleteTerm: () => ({ data: null, isLoading: false, error: null, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: vi.fn() }),
  useAcademicYears: () => ({ data: termsWire.years, isLoading: false, error: termsWire.yearsError, mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false, refetch: termsWire.refetchYears })
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/confirmation-dialog', () => ({
  ConfirmationDialog: ({ children, ...props }: any) => <div data-testid="confirmationdialog" {...props}>{children}</div>
}));

// Capture the dialog props so tests can drive the edit/submit flow.
let lastDialogProps: any = null;
vi.mock('@/components/academic/TermFormDialog', () => ({
  TermFormDialog: (props: any) => {
    lastDialogProps = props;
    return <div data-testid="TermFormDialog">{props.children || 'TermFormDialog'}</div>;
  }
}));

// Capture the table props so tests can trigger the edit handler.
let lastTableProps: any = null;
vi.mock('@/components/academic/TermsTable', () => ({
  TermsTable: (props: any) => {
    lastTableProps = props;
    return <div data-testid="TermsTable">{props.children || 'TermsTable'}</div>;
  }
}));

import { TermsTab } from '@/components/academic/TermsTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('TermsTab', () => {
  beforeEach(() => {
    termsWire.terms = [sampleTerm];
    termsWire.termsError = null;
    termsWire.years = [{ id: 'ay-1', name: '2026' }];
    termsWire.yearsError = null;
  });

  it('hands the loaded terms and academic years to the table and leaves Create enabled', () => {
    wrap(<TermsTab />);
    expect(screen.getByTestId('TermsTable')).toBeInTheDocument();
    expect(lastTableProps.terms).toEqual([sampleTerm]);
    expect(lastTableProps.academicYears).toEqual([{ id: 'ay-1', name: '2026' }]);
    expect(screen.getByText('Create').closest('[data-testid="button"]')).not.toHaveAttribute('disabled');
    expect(screen.queryByText('Terms unavailable')).toBeNull();
  });

  it('does not present a failed terms read as an empty term list', () => {
    termsWire.termsError = new Error('terms unavailable');
    wrap(<TermsTab />);
    expect(screen.getByText('Terms unavailable')).toBeInTheDocument();
    expect(screen.queryByText('No Terms')).toBeNull();
  });

  it('strips academic_year_id from the update payload on the edit path (UpdateTermDto whitelist)', async () => {
    updateMutateAsync.mockClear();
    wrap(<TermsTab />);

    // Open the edit dialog for the sample term.
    await act(async () => {
      lastTableProps.onEdit(sampleTerm);
    });

    // Submit the edit form.
    await act(async () => {
      await lastDialogProps.onSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });

    expect(updateMutateAsync).toHaveBeenCalledTimes(1);
    const arg = updateMutateAsync.mock.calls[0][0];
    expect(arg.id).toBe('term-1');
    // The forbidden create-only field must NOT be sent — backend would 400 otherwise.
    expect(arg.data).not.toHaveProperty('academic_year_id');
    // The whitelisted fields must still be present.
    expect(arg.data).toMatchObject({
      name: 'Term 1',
      number: 1,
      start_date: '2026-01-15',
      end_date: '2026-04-10',
      is_current: true,
    });
  });

  it('keeps academic_year_id on the create path (CreateTermDto requires it)', async () => {
    createMutateAsync.mockClear();
    wrap(<TermsTab />);

    // Open the create dialog and supply a year + dates via setFormData.
    await act(async () => {
      lastTableProps.onCreate();
    });
    await act(async () => {
      lastDialogProps.setFormData({
        academic_year_id: 'ay-1',
        name: 'Term 2',
        number: 2,
        start_date: '2026-05-01',
        end_date: '2026-08-01',
        is_current: false,
      });
    });
    await act(async () => {
      await lastDialogProps.onSubmit({ preventDefault: vi.fn() } as unknown as React.FormEvent);
    });

    expect(createMutateAsync).toHaveBeenCalledTimes(1);
    expect(createMutateAsync.mock.calls[0][0]).toHaveProperty('academic_year_id', 'ay-1');
  });
});
