import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/dialog', () => ({
  DialogTrigger: ({ children, ...props }: any) => <div data-testid="dialogtrigger" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

vi.mock('@/components/university/FacultyFormDialog', () => ({
  FacultyFormDialog: (props: any) => <div data-testid="FacultyFormDialog">{props.children || 'FacultyFormDialog'}</div>,
  FacultyFormData: (props: any) => <div data-testid="FacultyFormData">{props.children || 'FacultyFormData'}</div>,
  FormErrors: (props: any) => <div data-testid="FormErrors">{props.children || 'FormErrors'}</div>
}));

const uni = vi.hoisted(() => ({
  fetchFaculties: vi.fn((_tenantId: string) => Promise.resolve([{ id: 'f1', name: 'Faculty of Engineering', code: 'FOE', dean: null }])),
  fetchPotentialDeans: vi.fn(() => Promise.resolve([])),
}));
vi.mock('@/lib/api/university', () => ({
  fetchFaculties: uni.fetchFaculties,
  fetchPotentialDeans: uni.fetchPotentialDeans,
  createFaculty: vi.fn(),
  updateFaculty: vi.fn(),
  deleteFaculty: vi.fn(),
}));

vi.mock('@/components/university/FacultyTable', () => ({
  FacultyTable: ({ faculties }: { faculties: Array<{ name: string }> }) => <div data-testid="FacultyTable">{faculties.map((f) => f.name).join(',')}</div>,
  FacultyDeleteDialog: (props: any) => <div data-testid="FacultyDeleteDialog">{props.children || 'FacultyDeleteDialog'}</div>
}));

import { FacultyList } from '@/components/university/FacultyList';

const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('FacultyList', () => {
  it('shows the loading message, then fetches the tenant faculties and hands them to the admin table', async () => {
    wrap(<FacultyList />);
    expect(screen.getByText('Loading faculties...')).toBeInTheDocument();
    expect(await screen.findByTestId('FacultyTable')).toHaveTextContent('Faculty of Engineering');
    expect(uni.fetchFaculties).toHaveBeenCalledWith('t1');
    expect(screen.getByText('Faculties')).toBeInTheDocument();
    expect(screen.getByText('Add Faculty')).toBeInTheDocument();
  });
});
