import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

const authFixture = vi.hoisted(() => ({ role: 'admin' }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: authFixture.role }], hasRole: (role: string) => role === authFixture.role, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/lib/api/university', () => ({
  fetchDepartments: vi.fn().mockResolvedValue([]),
  fetchFacultiesSimple: vi.fn().mockResolvedValue([]),
  createDepartment: vi.fn(),
  updateDepartment: vi.fn(),
  deleteDepartment: vi.fn(),
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/university/DepartmentFormDialog', () => ({
  DepartmentFormDialog: (props: any) => <div data-testid="DepartmentFormDialog">{props.children || 'DepartmentFormDialog'}</div>,
  validateDepartmentForm: (props: any) => <div data-testid="validateDepartmentForm">{props.children || 'validateDepartmentForm'}</div>
}));

vi.mock('@/components/university/DepartmentTable', () => ({
  DepartmentTable: (props: any) => <div data-testid="DepartmentTable" data-read-only={String(props.readOnly)}>{props.children || 'DepartmentTable'}</div>,
  DeleteConfirmDialog: (props: any) => <div data-testid="DeleteConfirmDialog">{props.children || 'DeleteConfirmDialog'}</div>
}));

import { DepartmentList } from '@/components/university/DepartmentList';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('DepartmentList', () => {
  it('renders DepartmentList without crashing', () => {
    authFixture.role = 'admin';
    const { container } = wrap(<DepartmentList />);
    expect(container).toBeTruthy();
  });

  it('preserves department mutation controls for admitted admins', async () => {
    authFixture.role = 'admin';
    wrap(<DepartmentList />);

    await waitFor(() => expect(screen.getByTestId('DepartmentFormDialog')).toBeInTheDocument());
    expect(screen.getByTestId('DeleteConfirmDialog')).toBeInTheDocument();
    expect(screen.getByTestId('DepartmentTable')).toHaveAttribute('data-read-only', 'false');
  });

  it('does not expose guaranteed-403 controls to a dean', async () => {
    authFixture.role = 'dean';
    wrap(<DepartmentList />);

    await waitFor(() => expect(screen.getByTestId('DepartmentTable')).toBeInTheDocument());
    expect(screen.queryByTestId('DepartmentFormDialog')).toBeNull();
    expect(screen.queryByTestId('DeleteConfirmDialog')).toBeNull();
    expect(screen.getByTestId('DepartmentTable')).toHaveAttribute('data-read-only', 'true');
  });
});
