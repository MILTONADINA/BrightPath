import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useSchoolsDirectory', () => ({
  useSchoolsDirectory: () => ({
    searchQuery: '',
    setSearchQuery: vi.fn(),
    schoolsList: [
      { id: 's1', name: 'Sunrise Academy', address: '123 Main St', school_type: 'primary', principal_name: 'Dr. Alice', student_count: 300, staff_count: 25, status: 'active' },
      { id: 's2', name: 'Valley High', address: '456 Hill Rd', school_type: 'secondary', principal_name: null, student_count: 500, staff_count: 40, status: 'suspended' },
    ],
    schoolsLoading: false,
    isAddDialogOpen: false,
    setIsAddDialogOpen: vi.fn(),
    isEditDialogOpen: false,
    setIsEditDialogOpen: vi.fn(),
    isSuspendDialogOpen: false,
    setIsSuspendDialogOpen: vi.fn(),
    selectedSchool: null,
    formData: { name: '', address: '', phone: '', email: '', school_type: '' },
    setFormData: vi.fn(),
    createSchoolMutation: { mutate: vi.fn(), isPending: false },
    updateSchoolMutation: { mutate: vi.fn(), isPending: false },
    suspendSchoolMutation: { mutate: vi.fn(), isPending: false },
    handleAddSchool: vi.fn(),
    handleEditSchool: vi.fn(),
    handleSuspendSchool: vi.fn(),
    openEditDialog: vi.fn(),
    openSuspendDialog: vi.fn(),
  }),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...p }: any) => <div data-testid="card" {...p}>{children}</div>,
  CardContent: ({ children, ...p }: any) => <div {...p}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, variant, ...p }: any) => <button onClick={onClick} disabled={disabled} data-variant={variant} {...p}>{children}</button>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...p }: any) => <span data-testid="badge" {...p}>{children}</span>,
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ onChange, value, placeholder, ...p }: any) => <input onChange={onChange} value={value ?? ''} placeholder={placeholder} {...p} />,
}));

vi.mock('@/components/ui/label', () => ({ Label: ({ children, ...p }: any) => <label {...p}>{children}</label> }));

vi.mock('@/components/ui/textarea', () => ({
  Textarea: ({ onChange, value, ...p }: any) => <textarea onChange={onChange} value={value ?? ''} {...p} />,
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div>{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="loading-spinner" />,
}));

vi.mock('@/components/shared/DataTable', () => ({
  DataTable: ({ columns, data }: any) => (
    <div data-testid="datatable">
      {data.map((row: any) => (
        <div key={row.id} data-testid={`row-${row.id}`}>
          {columns.map((col: any) => (
            <span key={col.accessorKey || col.id}>
              {col.cell ? col.cell({ row: { original: row } }) : row[col.accessorKey]}
            </span>
          ))}
        </div>
      ))}
    </div>
  ),
}));

vi.mock('@/lib/api/owner', () => ({}));

import SchoolsDirectory from '@/pages/owner/SchoolsDirectory';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('SchoolsDirectory', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<SchoolsDirectory />);
    expect(container).toBeTruthy();
  });

  it('renders the Schools Directory heading', () => {
    wrap(<SchoolsDirectory />);
    expect(screen.getByText('Schools Directory')).toBeTruthy();
  });

  it('renders Add School button', () => {
    wrap(<SchoolsDirectory />);
    expect(screen.getByText('Add School')).toBeTruthy();
  });

  it('renders search input', () => {
    wrap(<SchoolsDirectory />);
    expect(screen.getByPlaceholderText('Search schools...')).toBeTruthy();
  });

  it('renders school list via DataTable', () => {
    wrap(<SchoolsDirectory />);
    expect(screen.getByTestId('datatable')).toBeTruthy();
    expect(screen.getByText('Sunrise Academy')).toBeTruthy();
    expect(screen.getByText('Valley High')).toBeTruthy();
  });

  it('renders school type badges', () => {
    wrap(<SchoolsDirectory />);
    expect(screen.getByText('primary')).toBeTruthy();
    expect(screen.getByText('secondary')).toBeTruthy();
  });

  it('dialogs are closed by default', () => {
    wrap(<SchoolsDirectory />);
    expect(screen.queryByTestId('dialog')).toBeNull();
  });
});
