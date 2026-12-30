import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/form', () => ({
  Form: ({ children, ...props }: any) => <div data-testid="form" {...props}>{children}</div>
}));

const formState = vi.hoisted(() => ({
  isLoading: true,
  isEditMode: false,
  navigate: vi.fn(),
}));

vi.mock('@/pages/teacher/hooks/useCreateAssignmentForm', () => ({
  useCreateAssignmentForm: () => ({
    form: { handleSubmit: () => () => Promise.resolve() },
    isEditMode: formState.isEditMode,
    isLoading: formState.isLoading,
    courses: [],
    terms: [],
    createAssignment: { isPending: false },
    updateAssignment: { isPending: false },
    navigate: formState.navigate,
  })
}));

vi.mock('@/pages/teacher/CreateAssignmentForm', () => ({
  CreateAssignmentForm: (props: any) => <div data-testid="CreateAssignmentForm">{props.children || 'CreateAssignmentForm'}</div>
}));

vi.mock('@/pages/teacher/CreateAssignmentSidebar', () => ({
  CreateAssignmentSidebar: (props: any) => <div data-testid="CreateAssignmentSidebar">{props.children || 'CreateAssignmentSidebar'}</div>
}));

import CreateAssignment from '@/pages/teacher/CreateAssignment';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('CreateAssignment', () => {
  beforeEach(() => {
    formState.isLoading = true;
    formState.isEditMode = false;
    formState.navigate.mockReset();
  });

  it('shows only the loading spinner while the form data loads', () => {
    wrap(<CreateAssignment />);
    expect(screen.getByTestId('loadingspinner')).toBeInTheDocument();
    expect(screen.queryByTestId('CreateAssignmentForm')).toBeNull();
  });

  it('shows the "Create Assignment" header with form and sidebar, and Back navigates to the assignments list', () => {
    formState.isLoading = false;
    wrap(<CreateAssignment />);
    expect(screen.getByTestId('pageheader')).toHaveAttribute('title', 'Create Assignment');
    expect(screen.getByTestId('CreateAssignmentForm')).toBeInTheDocument();
    expect(screen.getByTestId('CreateAssignmentSidebar')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Back to Assignments'));
    expect(formState.navigate).toHaveBeenCalledWith('/teacher/assignments');
  });

  it('titles the page "Edit Assignment" in edit mode', () => {
    formState.isLoading = false;
    formState.isEditMode = true;
    wrap(<CreateAssignment />);
    expect(screen.getByTestId('pageheader')).toHaveAttribute('title', 'Edit Assignment');
  });
});
