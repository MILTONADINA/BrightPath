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
vi.mock('@/components/ui/textarea', () => ({ Textarea: (props: any) => <textarea {...props} /> }));
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children }: any) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: any) => <div>{children}</div>,
  DialogTitle: ({ children }: any) => <div data-testid="dialog-title">{children}</div>,
  DialogDescription: ({ children }: any) => <div>{children}</div>,
  DialogFooter: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/select', () => ({
  Select: ({ children }: any) => <div>{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

import { IncidentForm } from '@/pages/admin/disciplinary/IncidentForm';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

const defaultFormData = {
  student_id: '',
  incident_date: '2026-04-11',
  category: '',
  severity: 'minor',
  description: '',
  location: '',
  witnesses: '',
};

const mockStudents = [
  { id: 's1', first_name: 'Alice', last_name: 'Smith', admission_number: 'ADM001' },
  { id: 's2', first_name: 'Bob', last_name: 'Jones', admission_number: 'ADM002' },
];

describe('IncidentForm', () => {
  it('renders nothing when closed', () => {
    const { queryByTestId } = wrap(
      <IncidentForm
        open={false}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isSubmitting={false}
        isEditing={false}
        students={mockStudents}
      />
    );
    expect(queryByTestId('dialog')).toBeNull();
  });

  it('shows Report Behavior Incident title when open and not editing', () => {
    const { getByTestId } = wrap(
      <IncidentForm
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isSubmitting={false}
        isEditing={false}
        students={mockStudents}
      />
    );
    expect(getByTestId('dialog-title').textContent).toBe('Report Behavior Incident');
  });

  it('shows Edit Incident title when isEditing is true', () => {
    const { getByTestId } = wrap(
      <IncidentForm
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isSubmitting={false}
        isEditing={true}
        students={mockStudents}
      />
    );
    expect(getByTestId('dialog-title').textContent).toBe('Edit Incident');
  });

  it('shows Report Incident button when not editing', () => {
    const { getByText } = wrap(
      <IncidentForm
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isSubmitting={false}
        isEditing={false}
        students={mockStudents}
      />
    );
    expect(getByText('Report Incident')).toBeTruthy();
  });

  it('shows Update button when editing', () => {
    const { getByText } = wrap(
      <IncidentForm
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isSubmitting={false}
        isEditing={true}
        students={mockStudents}
      />
    );
    expect(getByText('Update')).toBeTruthy();
  });

  it('opens with the report title but lists no student options when students are undefined', () => {
    const { getByText, queryByText } = wrap(
      <IncidentForm
        open={true}
        onOpenChange={vi.fn()}
        formData={defaultFormData}
        onFormDataChange={vi.fn()}
        onSubmit={vi.fn()}
        isSubmitting={false}
        isEditing={false}
        students={undefined}
      />
    );
    expect(getByText('Report Behavior Incident')).toBeInTheDocument();
    expect(queryByText(/Alice/)).toBeNull();
    expect(queryByText(/Bob/)).toBeNull();
  });
});
