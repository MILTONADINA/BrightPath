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

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() } }));

vi.mock('@/lib/utils', () => ({
  formatCurrency: (val: number, currency = 'KES') => `${currency} ${val.toLocaleString()}`,
  cn: (...args: any[]) => args.filter(Boolean).join(' '),
}));

vi.mock('@/hooks/useFees', () => ({
  useFees: () => ({ data: [], isLoading: false }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button data-testid="button" {...props}>{children}</button>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: (props: any) => <input data-testid="input" {...props} />,
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <label data-testid="label" {...props}>{children}</label>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/table', () => ({
  Table: ({ children, ...props }: any) => <div data-testid="table" {...props}>{children}</div>,
  TableBody: ({ children, ...props }: any) => <div data-testid="tablebody" {...props}>{children}</div>,
  TableCell: ({ children, ...props }: any) => <div data-testid="tablecell" {...props}>{children}</div>,
  TableHead: ({ children, ...props }: any) => <div data-testid="tablehead" {...props}>{children}</div>,
  TableHeader: ({ children, ...props }: any) => <div data-testid="tableheader" {...props}>{children}</div>,
  TableRow: ({ children, ...props }: any) => <div data-testid="tablerow" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, ...props }: any) => <div data-testid="selectitem" {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: (props: any) => <div data-testid="selectvalue" {...props} />,
}));

import { FeeStructureTable, FeeStructureDialog, type FeeStructureForm } from '@/pages/finance/FeeProfilesComponents';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const mockStructure = {
  id: 'fs1',
  name: 'Term 1 Tuition',
  amount: 15000,
  category: 'tuition',
  billing_frequency: 'per_term',
  is_active: true,
  is_mandatory: true,
};

const defaultFormData: FeeStructureForm = {
  name: '',
  // INV-MONEY-002: FeeStructureForm.amount is the exact decimal STRING that goes
  // on the wire (@IsExactMoney rejects a JSON number).
  amount: '0',
  category: 'tuition',
  billing_frequency: 'per_term',
  academic_year_id: '',
  is_active: true,
  is_mandatory: false,
};

describe('FeeStructureTable', () => {
  it('shows only a progress spinner, not the fee table, while loading', () => {
    const { getByRole, queryByTestId } = wrap(
      <FeeStructureTable
        isLoading={true}
        filteredStructures={[]}
        feeCurrency={{ kind: 'unavailable' }}
        searchQuery=""
        setSearchQuery={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    expect(getByRole('progressbar')).toBeInTheDocument();
    expect(queryByTestId('table')).toBeNull();
  });

  it('renders empty row when no structures', () => {
    const { getByTestId } = wrap(
      <FeeStructureTable
        isLoading={false}
        filteredStructures={[]}
        feeCurrency={{ kind: 'unavailable' }}
        searchQuery=""
        setSearchQuery={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    expect(getByTestId('table')).toBeTruthy();
  });

  it('renders fee structures in the tenant-resolved currency (INV-MONEY-001)', () => {
    const { getByText } = wrap(
      <FeeStructureTable
        isLoading={false}
        filteredStructures={[mockStructure as any]}
        feeCurrency={{ kind: 'single', currency: 'NGN' }}
        searchQuery=""
        setSearchQuery={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    expect(getByText('NGN 15000.00')).toBeInTheDocument();
  });

  it('with structures not yet supplied shows the column headers, no spinner and no fee rows', () => {
    const { getAllByTestId, getByTestId, queryByRole, queryByText } = wrap(
      <FeeStructureTable
        isLoading={false}
        filteredStructures={undefined}
        feeCurrency={{ kind: 'unavailable' }}
        searchQuery=""
        setSearchQuery={vi.fn()}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );
    expect(queryByRole('progressbar')).toBeNull();
    expect(getByTestId('table')).toHaveTextContent(/^NameAmountCategoryFrequencyDetailsActions/);
    expect(getAllByTestId('tablerow')).toHaveLength(1);
    expect(queryByText('Term 1 Tuition')).toBeNull();
  });
});

describe('FeeStructureDialog', () => {
  it('renders nothing when closed', () => {
    const { container } = wrap(
      <FeeStructureDialog
        isOpen={false}
        setIsOpen={vi.fn()}
        editingId={null}
        formData={defaultFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        isBusy={false}
        academicYears={[]}
      />
    );
    expect(container.querySelector('[data-testid="dialog"]')).toBeNull();
  });

  it('renders dialog when open', () => {
    const { getByTestId } = wrap(
      <FeeStructureDialog
        isOpen={true}
        setIsOpen={vi.fn()}
        editingId={null}
        formData={defaultFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        isBusy={false}
        academicYears={[{ id: 'ay1', name: '2025', is_current: true }]}
      />
    );
    expect(getByTestId('dialog')).toBeTruthy();
  });

  it('names the resolved tenant currency beside the editable amount (INV-MONEY-001)', () => {
    const { getByText } = wrap(
      <FeeStructureDialog
        isOpen={true}
        setIsOpen={vi.fn()}
        editingId="fee-1"
        formData={{ ...defaultFormData, amount: '15000.00' }}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        isBusy={false}
        feeCurrency={{ kind: 'single', currency: 'NGN' }}
        academicYears={[{ id: 'ay1', name: '2025', is_current: true }]}
      />
    );
    expect(getByText('Amount (NGN)')).toBeInTheDocument();
  });

  it('shows the min-0.01 inline error when amount is the default 0 (mirrors backend @Min(0.01))', () => {
    const { getByText } = wrap(
      <FeeStructureDialog
        isOpen={true}
        setIsOpen={vi.fn()}
        editingId={null}
        formData={defaultFormData}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        isBusy={false}
        academicYears={[{ id: 'ay1', name: '2025', is_current: true }]}
      />
    );
    expect(getByText('Amount must be at least 0.01')).toBeTruthy();
  });

  it('shows the min-0.01 inline error when the amount field is empty', () => {
    const { getByText } = wrap(
      <FeeStructureDialog
        isOpen={true}
        setIsOpen={vi.fn()}
        editingId={null}
        formData={{ ...defaultFormData, amount: '' }}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        isBusy={false}
        academicYears={[{ id: 'ay1', name: '2025', is_current: true }]}
      />
    );
    expect(getByText('Amount must be at least 0.01')).toBeTruthy();
  });

  it('hides the inline error once amount is at least 0.01', () => {
    const { queryByText } = wrap(
      <FeeStructureDialog
        isOpen={true}
        setIsOpen={vi.fn()}
        editingId={null}
        formData={{ ...defaultFormData, amount: '15000.00' }}
        setFormData={vi.fn()}
        onSubmit={vi.fn()}
        isBusy={false}
        academicYears={[{ id: 'ay1', name: '2025', is_current: true }]}
      />
    );
    expect(queryByText('Amount must be at least 0.01')).toBeNull();
  });
});
