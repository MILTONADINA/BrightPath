import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
let materialsError: Error | null = null;

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));
const hookArgs = vi.hoisted(() => ({ staff: [] as unknown[][], subjects: [] as unknown[][], materials: [] as unknown[][] }));
vi.mock('@/hooks/useTeacher', () => ({
  useStaffRecord: (...args: unknown[]) => { hookArgs.staff.push(args); return { data: { id: 's1' }, error: null, refetch: vi.fn() }; },
  useTeacherClassSubjects: (...args: unknown[]) => { hookArgs.subjects.push(args); return { data: [], isLoading: false, error: null, refetch: vi.fn() }; },
  useTeacherMaterials: (...args: unknown[]) => { hookArgs.materials.push(args); return { data: [], isLoading: false, error: materialsError, refetch: vi.fn() }; },
}));
vi.mock('@/hooks/useCourseMaterials', () => ({
  useUploadCourseMaterial: () => ({ mutate: vi.fn() }), useDeleteCourseMaterial: () => ({ mutate: vi.fn() }), useDownloadCourseMaterial: () => ({ mutate: vi.fn() }),
}));
vi.mock('@/components/shared/ErrorState', () => ({ ErrorState: () => <div data-testid="read-error">read-error</div> }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/skeleton', () => ({
  Skeleton: ({ children, ...props }: any) => <div data-testid="skeleton" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/pages/teacher/MaterialsList', () => ({
  MaterialsListCard: (props: any) => <div data-testid="MaterialsListCard">{props.children || 'MaterialsListCard'}</div>
}));

vi.mock('@/pages/teacher/MaterialUploadDialog', () => ({
  MaterialUploadDialog: (props: any) => <div data-testid="MaterialUploadDialog">{props.children || 'MaterialUploadDialog'}</div>
}));

import Materials from '@/pages/teacher/Materials';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('Materials', () => {
  it('INV-TRUTH-001: distinguishes a materials outage from an empty library', () => { materialsError = new Error('offline'); const { getByTestId, queryByText } = wrap(<Materials />); expect(getByTestId('read-error')).toBeTruthy(); expect(queryByText('Course Materials')).toBeNull(); materialsError = null; });
  it('scopes the staff, course and material reads to the signed-in teacher and shows the library', () => {
    const { getByTestId, getByText, queryByTestId } = wrap(<Materials />);
    expect(hookArgs.staff[hookArgs.staff.length - 1]).toEqual(['u1', 't1']);
    expect(hookArgs.subjects[hookArgs.subjects.length - 1]).toEqual(['s1', 't1']);
    expect(hookArgs.materials[hookArgs.materials.length - 1]).toEqual(['s1']);
    expect(getByTestId('pageheader')).toHaveAttribute('title', 'Course Materials');
    expect(getByText('Upload Material')).toBeInTheDocument();
    expect(getByTestId('MaterialsListCard')).toBeInTheDocument();
    expect(queryByTestId('read-error')).toBeNull();
  });
});
