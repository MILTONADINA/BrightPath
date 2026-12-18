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

const dept = vi.hoisted(() => ({
  department: null as { id: string; name: string } | null,
  refetch: vi.fn(),
  fetchDepartmentStaff: vi.fn(),
}));

vi.mock('@/hooks/useHODDepartment', () => ({
  useHODDepartment: () => ({ data: dept.department, isLoading: false, error: null, refetch: dept.refetch })
}));

vi.mock('@/lib/api/hod', () => ({
  fetchDepartmentStaff: dept.fetchDepartmentStaff
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title, description }: { title: string; description?: string }) => (
    <div data-testid="pageheader"><h1>{title}</h1>{description ? <p>{description}</p> : null}</div>
  )
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/avatar', () => ({
  Avatar: ({ children, ...props }: any) => <div data-testid="avatar" {...props}>{children}</div>,
  AvatarFallback: ({ children, ...props }: any) => <div data-testid="avatarfallback" {...props}>{children}</div>,
  AvatarImage: ({ children, ...props }: any) => <div data-testid="avatarimage" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

import DepartmentStaff from '@/pages/hod/DepartmentStaff';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('DepartmentStaff', () => {
  it('tells an HOD with no department that none is assigned and requests no staff', () => {
    dept.department = null;
    dept.fetchDepartmentStaff.mockReset();
    const { getByText, getByRole } = wrap(<DepartmentStaff />);
    expect(getByRole('heading', { name: 'Department Staff' })).toBeTruthy();
    expect(getByText('No department assigned')).toBeTruthy();
    expect(dept.fetchDepartmentStaff).not.toHaveBeenCalled();
  });

  it('loads the department\'s staff by department id and shows each member with number and email', async () => {
    dept.department = { id: 'd1', name: 'Science' };
    dept.fetchDepartmentStaff.mockReset().mockResolvedValue([
      { id: 'st1', user_id: 'u9', staff_number: 'EMP-7', profiles: { full_name: 'Jane Doe', email: 'jane@school.test' } },
    ]);
    const { findByText, getByText, getByRole, getByTestId } = wrap(<DepartmentStaff />);
    expect(getByTestId('loadingspinner')).toBeTruthy();
    expect(await findByText('Jane Doe')).toBeTruthy();
    expect(dept.fetchDepartmentStaff).toHaveBeenCalledExactlyOnceWith('d1');
    expect(getByRole('heading', { name: 'Science Staff' })).toBeTruthy();
    expect(getByText('1 staff members in this department')).toBeTruthy();
    expect(getByText('EMP-7')).toBeTruthy();
    expect(getByText('jane@school.test')).toBeTruthy();
  });

  it('shows the no-staff message for a department with no members', async () => {
    dept.department = { id: 'd2', name: 'Arts' };
    dept.fetchDepartmentStaff.mockReset().mockResolvedValue([]);
    const { findByText } = wrap(<DepartmentStaff />);
    expect(await findByText('No staff members assigned to this department yet')).toBeTruthy();
  });
});
