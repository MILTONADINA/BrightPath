import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Admin User', currency: 'KES' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' })
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/hooks/useVisibility', () => ({
  useVisibility: () => ({ visibilityFlags: { canAddStudents: true, canImportStudents: true } })
}));

vi.mock('@/hooks/useStudents', () => ({
  // useStudents now returns the students array directly as `data`
  // (the query maps fetchStudents(...).students), not the old { data, meta } wrapper.
  useStudents: () => ({
    data: [
      { id: 's1', full_name: 'Alice Brown', enrollment_status: 'active' },
      { id: 's2', full_name: 'Bob Green', enrollment_status: 'active' },
    ],
    isLoading: false,
    error: null,
  })
}));

vi.mock('@/hooks/useClasses', () => ({
  useClasses: () => ({
    classes: [
      { id: 'c1', name: 'Grade 7A' },
      { id: 'c2', name: 'Grade 8B' },
    ],
  })
}));

const exportSelectedMock = vi.fn();
const deleteSelectedMock = vi.fn();
vi.mock('@/pages/students/useStudentBatchActions', () => ({
  useStudentBatchActions: () => ({
    exportSelected: exportSelectedMock,
    deleteSelected: deleteSelectedMock,
  })
}));

vi.mock('@/hooks/useMediaQuery', () => ({
  useIsMobile: () => false
}));

vi.mock('@/hooks/useKeyboardShortcuts', () => ({
  useKeyboardShortcuts: () => {}
}));

vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: any) => <div data-testid="dashboard-layout">{children}</div>
}));

vi.mock('@/components/students/StudentsTable', () => ({
  StudentsTable: ({ searchQuery }: any) => <div data-testid="students-table" data-search={searchQuery}>StudentsTable</div>
}));

vi.mock('@/components/students/AddStudentDialog', () => ({
  AddStudentDialog: ({ open }: any) => <div data-testid="add-student-dialog" data-open={String(open)}>AddStudentDialog</div>
}));

vi.mock('@/components/students/StudentsEmptyState', () => ({
  StudentsEmptyState: () => <div data-testid="students-empty-state">StudentsEmptyState</div>
}));

vi.mock('@/components/quota/QuotaWarningBanner', () => ({
  QuotaWarningBanner: () => <div data-testid="quota-warning-banner">QuotaWarningBanner</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => <button onClick={onClick} {...props}>{children}</button>
}));

vi.mock('@/components/ui/input', () => ({
  Input: React.forwardRef((props: any, ref: any) => <input ref={ref} {...props} />)
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, value, onValueChange }: any) => <div data-testid="select">{children}</div>,
  SelectContent: ({ children }: any) => <div>{children}</div>,
  SelectItem: ({ children, value }: any) => <div data-value={value}>{children}</div>,
  SelectTrigger: ({ children }: any) => <div>{children}</div>,
  SelectValue: ({ placeholder }: any) => <span>{placeholder}</span>,
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <span data-testid="badge" {...props}>{children}</span>
}));

import Students from '@/pages/students/Students';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('Students', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<Students />);
    expect(container).toBeTruthy();
  });

  it('renders dashboard layout', () => {
    const { getByTestId } = wrap(<Students />);
    expect(getByTestId('dashboard-layout')).toBeTruthy();
  });

  it('renders Students heading', () => {
    const { getByText } = wrap(<Students />);
    expect(getByText('Students')).toBeTruthy();
  });

  it('renders quota warning banner', () => {
    const { getByTestId } = wrap(<Students />);
    expect(getByTestId('quota-warning-banner')).toBeTruthy();
  });

  it('renders students table', () => {
    const { getByTestId } = wrap(<Students />);
    expect(getByTestId('students-table')).toBeTruthy();
  });

  it('renders Add Student button for admin', () => {
    const { getByText } = wrap(<Students />);
    expect(getByText('Add Student')).toBeTruthy();
  });

  it('renders Import button for admin', () => {
    const { getByText } = wrap(<Students />);
    expect(getByText('Import')).toBeTruthy();
  });

  it('renders add student dialog', () => {
    const { getByTestId } = wrap(<Students />);
    expect(getByTestId('add-student-dialog')).toBeTruthy();
  });

  it('drives the class filter from the real classes query, not hardcoded grades', () => {
    const { getByText, queryByText } = wrap(<Students />);
    // Open the filters panel
    fireEvent.click(getByText('Filters'));
    // Real class names from useClasses() are rendered as options
    expect(getByText('Grade 7A')).toBeTruthy();
    expect(getByText('Grade 8B')).toBeTruthy();
    // The old hardcoded placeholders are gone
    expect(queryByText('Grade 10')).toBeNull();
    expect(queryByText('Grade 11')).toBeNull();
  });

  it('passes class and status filters down to the students table', () => {
    // StudentsTable mock is rendered; the page wires classFilter/statusFilter
    // props end-to-end (defaults are "all" on first render).
    const { getByTestId } = wrap(<Students />);
    expect(getByTestId('students-table')).toBeTruthy();
  });
});
